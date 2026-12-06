"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { PublicCacheRefreshNotice } from "@/components/admin/public-cache-refresh-notice";
import { CoordinateOverrideFields } from "@/components/location/coordinate-override-fields";
import { useSnackbar } from "@/components/providers/snackbar-provider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MarkdownEditor } from "@/components/ui/markdown-editor";
import { Select } from "@/components/ui/select";
import { LONG_TEXTAREA_MAX_LENGTH } from "@/components/ui/textarea-with-counter";
import { VisitTrailFields } from "@/components/visits/visit-trail-fields";
import { apiFetch } from "@/lib/api";
import { getCurrentFinnishDate } from "@/lib/fi-date";
import {
  type CoordinateInputValue,
  formatCoordinateInputValue,
  parseOptionalCoordinateInput,
} from "@/lib/location";
import type {
  Park,
  Visit,
  VisitCreateRequest,
  VisitLocationChoices,
  VisitUpdateRequest,
  VisitWithPark,
} from "@/lib/parks";
import { revalidatePublicCache } from "@/lib/public-cache";
import { getAdditionalVisitAreas } from "@/lib/public-visits";
import { appRoutes, createPathWithSearchParams } from "@/lib/routes";

interface VisitFormProps {
  parks: Park[];
  visitToEdit?: VisitWithPark;
  defaultParkSlug?: string;
}

const MAX_ADDITIONAL_LOCATIONS = 50;
const MAX_ADDITIONAL_LOCATION_NAME_LENGTH = 80;
const parseAdditionalLocations = (value: string) => [
  ...new Set(
    value
      .split("\n")
      .map((name) => name.trim())
      .filter(Boolean),
  ),
];

export const VisitForm = ({ parks, visitToEdit, defaultParkSlug }: VisitFormProps) => {
  const t = useTranslations("controlPanel.visits.form");
  const { showSnackbar } = useSnackbar();
  const router = useRouter();
  const isEditing = !!visitToEdit;

  const [mainPark, setMainPark] = useState<VisitLocationChoices["mainPark"]>();
  const [parkSlug, setParkSlug] = useState(visitToEdit?.park.slug ?? defaultParkSlug ?? "");
  const [visitedOn, setVisitedOn] = useState(
    () => visitToEdit?.visitedOn ?? getCurrentFinnishDate(),
  );
  const [additionalAreasText, setAdditionalAreasText] = useState(() =>
    getAdditionalVisitAreas(visitToEdit ?? {}).join("\n"),
  );
  const [additionalTrailsText, setAdditionalTrailsText] = useState(
    () => visitToEdit?.additionalTrails?.join("\n") ?? "",
  );
  const [trailIds, setTrailIds] = useState<number[]>(
    () => visitToEdit?.trails?.map((trail) => trail.id) ?? [],
  );
  const [savedTrailIds, setSavedTrailIds] = useState(trailIds);
  const [areaIds, setAreaIds] = useState<number[]>(
    () => visitToEdit?.areas?.map(({ id }) => id) ?? [],
  );
  const [savedAreaIds, setSavedAreaIds] = useState(areaIds);
  const areasChanged =
    areaIds.length !== savedAreaIds.length || areaIds.some((id) => !savedAreaIds.includes(id));
  const trailsChanged =
    [...trailIds].sort((a, b) => a - b).join(",") !==
    [...savedTrailIds].sort((a, b) => a - b).join(",");
  const [author, setAuthor] = useState(visitToEdit?.author ?? "");
  const [location, setLocation] = useState<CoordinateInputValue>(
    formatCoordinateInputValue(visitToEdit?.location ?? null),
  );
  const [note, setNote] = useState(visitToEdit?.note ?? "");
  const [status, setStatus] = useState(visitToEdit?.status ?? "draft");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cacheRefreshFailed, setCacheRefreshFailed] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState({
    visitedOn: visitToEdit?.visitedOn ?? "",
    additionalAreasText,
    additionalTrailsText,
    author: visitToEdit?.author ?? "",
    location: formatCoordinateInputValue(visitToEdit?.location ?? null),
    note: visitToEdit?.note ?? "",
  });
  const additionalAreasChanged = additionalAreasText !== savedSnapshot.additionalAreasText;
  const additionalTrailsChanged = additionalTrailsText !== savedSnapshot.additionalTrailsText;
  const isEditDirty =
    !visitToEdit ||
    trailsChanged ||
    areasChanged ||
    visitedOn !== savedSnapshot.visitedOn ||
    additionalAreasChanged ||
    additionalTrailsChanged ||
    author !== savedSnapshot.author ||
    location.lat !== savedSnapshot.location.lat ||
    location.lon !== savedSnapshot.location.lon ||
    note !== savedSnapshot.note;
  const isNoteTooLong = note.length > LONG_TEXTAREA_MAX_LENGTH;
  const hasParkSlugError = errors.parkSlug !== undefined;
  const hasVisitedOnError = errors.visitedOn !== undefined;
  const hasLocationError = errors.location !== undefined;

  const selectPark = (slug: string) => {
    setParkSlug(slug);
    setTrailIds([]);
    setAreaIds([]);
    setMainPark(undefined);
  };

  const handleBack = () => {
    router.back();
  };

  const revalidateVisitPublicViews = async ({
    expireImmediately = false,
    parkSlug,
    previousTripSlug = null,
    nextTripSlug = null,
  }: {
    nextTripSlug?: string | null;
    parkSlug: string;
    previousTripSlug?: string | null;
    expireImmediately?: boolean;
  }) => {
    const tripSlugs = [...new Set([previousTripSlug, nextTripSlug].filter(Boolean))];

    if (tripSlugs.length === 0) {
      return revalidatePublicCache({ expireImmediately, parkSlug });
    }

    const results = await Promise.all(
      tripSlugs.map((tripSlug, index) =>
        revalidatePublicCache({
          parkSlug: index === 0 ? parkSlug : null,
          tripSlug,
          expireImmediately,
        }),
      ),
    );
    return results.every(Boolean);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mainPark !== undefined) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const requestedStatus =
      submitter instanceof HTMLButtonElement && submitter.name === "status"
        ? (submitter.value as "draft" | "published")
        : undefined;
    const previewAfterSave =
      submitter instanceof HTMLButtonElement &&
      submitter.name === "intent" &&
      submitter.value === "preview";
    if (
      requestedStatus === "draft" &&
      status === "published" &&
      !window.confirm(t("withdrawConfirm"))
    ) {
      return;
    }
    setErrors({});

    const validationErrors: Record<string, string> = {};
    if (!isEditing && !parkSlug) {
      validationErrors.parkSlug = t("validation.parkRequired");
    }
    if (!visitedOn) {
      validationErrors.visitedOn = t("validation.dateRequired");
    }

    const parsedLocation = parseOptionalCoordinateInput(location);
    if (parsedLocation.kind === "invalid") {
      validationErrors.location = t("validation.locationInvalid");
    }

    const additionalAreas = parseAdditionalLocations(additionalAreasText);
    const additionalTrails = parseAdditionalLocations(additionalTrailsText);
    for (const [field, names, changed] of [
      ["additionalAreas", additionalAreas, additionalAreasChanged],
      ["additionalTrails", additionalTrails, additionalTrailsChanged],
    ] as const) {
      if (isEditing && !changed) continue;
      if (
        names.length > MAX_ADDITIONAL_LOCATIONS ||
        names.some((name) => name.length > MAX_ADDITIONAL_LOCATION_NAME_LENGTH)
      ) {
        validationErrors[field] = t("validation.additionalLocations", {
          count: MAX_ADDITIONAL_LOCATIONS,
          length: MAX_ADDITIONAL_LOCATION_NAME_LENGTH,
        });
      }
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    if (isEditing && !isEditDirty && requestedStatus === undefined) {
      return;
    }

    let shouldResetSubmittingState = true;
    setIsSubmitting(true);
    try {
      if (isEditing && visitToEdit) {
        const payload: VisitUpdateRequest = {
          visitedOn,
          ...(additionalAreasChanged ? { additionalAreas } : {}),
          ...(additionalTrailsChanged ? { additionalTrails } : {}),
          author: author || null,
          location: parsedLocation.kind === "value" ? parsedLocation.value : null,
          note: note || null,
          ...(trailsChanged ? { trailIds } : {}),
          ...(areasChanged ? { areaIds } : {}),
          ...(requestedStatus ? { status: requestedStatus } : {}),
        };
        await apiFetch(`/api/visits/${visitToEdit.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        const cacheRefreshed = await revalidateVisitPublicViews({
          expireImmediately:
            requestedStatus !== undefined ||
            trailsChanged ||
            areasChanged ||
            additionalAreasChanged ||
            additionalTrailsChanged,
          parkSlug: visitToEdit.park.slug,
          previousTripSlug: visitToEdit.trip?.slug ?? null,
          nextTripSlug: visitToEdit.trip?.slug ?? null,
        });
        setCacheRefreshFailed(!cacheRefreshed);
        setSavedTrailIds(trailIds);
        setSavedAreaIds(areaIds);
        if (requestedStatus) setStatus(requestedStatus);
        setSavedSnapshot({
          visitedOn,
          additionalAreasText,
          additionalTrailsText,
          author: author || "",
          location: formatCoordinateInputValue(
            parsedLocation.kind === "value" ? parsedLocation.value : null,
          ),
          note: note || "",
        });
        showSnackbar({
          action: { href: appRoutes.controlPanel.visits, label: t("viewAllVisits") },
          message: cacheRefreshed ? t("updateSuccess") : t("savedCacheRefreshFailed"),
          tone: "success",
        });
        if (previewAfterSave) {
          router.push(appRoutes.controlPanel.previewVisit(visitToEdit.id));
        } else {
          router.refresh();
        }
      } else {
        const payload: VisitCreateRequest = {
          visitedOn,
          ...(additionalAreas.length > 0 ? { additionalAreas } : {}),
          ...(additionalTrails.length > 0 ? { additionalTrails } : {}),
          author: author || null,
          location: parsedLocation.kind === "value" ? parsedLocation.value : null,
          note: note || null,
          status: requestedStatus ?? "published",
          ...(trailIds.length > 0 ? { trailIds } : {}),
          ...(areaIds.length > 0 ? { areaIds } : {}),
        };
        const createdVisit = await apiFetch<Visit>(`/api/parks/${parkSlug}/visits`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        const cacheRefreshed =
          payload.status === "published"
            ? await revalidateVisitPublicViews({ parkSlug, expireImmediately: true })
            : true;
        shouldResetSubmittingState = false;
        router.push(
          createPathWithSearchParams(appRoutes.controlPanel.editVisit(createdVisit.id), {
            created: 1,
            status: payload.status,
            refreshFailed: cacheRefreshed ? null : 1,
          }),
        );
      }
    } catch (error) {
      showSnackbar({
        message: error instanceof Error ? error.message : String(error),
        tone: "error",
      });
    } finally {
      if (shouldResetSubmittingState) {
        setIsSubmitting(false);
      }
    }
  };

  const handleDelete = async () => {
    if (!visitToEdit) return;
    if (!window.confirm(t("deleteConfirm"))) {
      return;
    }
    setIsSubmitting(true);
    try {
      await apiFetch(`/api/visits/${visitToEdit.id}`, { method: "DELETE" });
      await revalidateVisitPublicViews({
        parkSlug: visitToEdit.park.slug,
        previousTripSlug: visitToEdit.trip?.slug ?? null,
      });
      router.push(appRoutes.controlPanel.visits);
      router.refresh();
    } catch (error) {
      showSnackbar({
        message: error instanceof Error ? error.message : String(error),
        tone: "error",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClassName =
    "flex w-full rounded-xl border border-input bg-control px-3 py-2 text-sm ring-offset-background shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.06)]";

  return (
    <form onSubmit={handleSubmit} className="mt-6 max-w-xl space-y-6">
      {cacheRefreshFailed && visitToEdit !== undefined && (
        <PublicCacheRefreshNotice
          parkSlug={visitToEdit.park.slug}
          tripSlugs={[visitToEdit.trip?.slug]}
          failureMessage={t("savedCacheRefreshFailed")}
          retryLabel={t("retryCacheRefresh")}
          retryingLabel={t("retryingCacheRefresh")}
          successMessage={t("cacheRefreshRetried")}
        />
      )}
      <div className="space-y-2">
        <Label htmlFor="park" required>
          {t("parkLabel")}
        </Label>
        {isEditing ? (
          <div className={inputClassName}>{visitToEdit?.park.name}</div>
        ) : (
          <Select
            id="park"
            value={parkSlug}
            onChange={(event) => selectPark(event.target.value)}
            aria-describedby={mainPark === undefined ? undefined : "visit-main-park"}
            className="h-10"
          >
            <option value="">{t("parkPlaceholder")}</option>
            {parks.map((park) => (
              <option key={park.slug} value={park.slug}>
                {park.name}
              </option>
            ))}
          </Select>
        )}
        {mainPark !== undefined && (
          <div className="space-y-2">
            <p id="visit-main-park" role="status" className="text-sm text-muted-foreground">
              {t("subareaVisit", { park: mainPark.name })}
            </p>
            {parks.some(({ slug }) => slug === mainPark.slug) && (
              <Button type="button" variant="outline" onClick={() => selectPark(mainPark.slug)}>
                {t("useMainPark")}
              </Button>
            )}
          </div>
        )}
        {hasParkSlugError && <p className="text-sm text-destructive">{errors.parkSlug}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="visitedOn" required>
          {t("dateLabel")}
        </Label>
        <input
          id="visitedOn"
          type="date"
          lang="fi"
          value={visitedOn}
          onChange={(e) => setVisitedOn(e.target.value)}
          className={`${inputClassName} h-10 max-w-56`}
        />
        {hasVisitedOnError && <p className="text-sm text-destructive">{errors.visitedOn}</p>}
      </div>

      {parkSlug !== "" && (
        <VisitTrailFields
          key={parkSlug}
          parkSlug={parkSlug}
          selectedIds={trailIds}
          onChange={setTrailIds}
          areaSelection={{ ids: areaIds, onChange: setAreaIds }}
          onMainParkChange={setMainPark}
          disabled={isSubmitting}
        />
      )}

      {(
        [
          ["additionalAreas", additionalAreasText, setAdditionalAreasText],
          ["additionalTrails", additionalTrailsText, setAdditionalTrailsText],
        ] as const
      ).map(([field, value, setValue]) => {
        const inputId = `visit-${field}`;
        const error = errors[field];
        return (
          <div className="space-y-2" key={field}>
            <Label htmlFor={inputId}>{t(`${field}Label`)}</Label>
            <textarea
              id={inputId}
              aria-describedby={error ? `${inputId}-help ${inputId}-error` : `${inputId}-help`}
              aria-invalid={Boolean(error)}
              className={`${inputClassName} min-h-20`}
              disabled={isSubmitting}
              rows={3}
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
            <p id={`${inputId}-help`} className="text-sm text-muted-foreground">
              {t(`${field}Help`)}
            </p>
            {error !== undefined && (
              <p id={`${inputId}-error`} className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
          </div>
        );
      })}

      <div className="space-y-2">
        <CoordinateOverrideFields
          clearButtonLabel={t("clearLocation")}
          coordinate={location}
          description={t("locationDescription")}
          errorMessage={hasLocationError ? errors.location : undefined}
          inputClassName={inputClassName}
          latitudeInputId="visit-location-lat"
          latitudeLabel={t("locationLatitudeLabel")}
          longitudeInputId="visit-location-lon"
          longitudeLabel={t("locationLongitudeLabel")}
          onCoordinateChange={setLocation}
          searchInputId="visit-location-search"
          searchLabel={t("locationSearchLabel")}
          searchPlaceholder={t("locationSearchPlaceholder")}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="author">{t("authorLabel")}</Label>
        <input
          id="author"
          type="text"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder={t("authorPlaceholder")}
          className={`${inputClassName} h-10`}
        />
      </div>

      <MarkdownEditor
        id="note"
        label={t("noteLabel")}
        value={note}
        onValueChange={setNote}
        placeholder={t("notePlaceholder")}
        inputClassName={inputClassName}
      />

      {!isEditing && <p className="text-sm text-muted-foreground">{t("publishOrDraftHelp")}</p>}
      {isEditing && (
        <p className="text-sm font-medium">
          {status === "published" ? t("publishedStatus") : t("draftStatus")}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Button
          type="submit"
          disabled={
            isSubmitting || isNoteTooLong || mainPark !== undefined || (isEditing && !isEditDirty)
          }
        >
          {isSubmitting ? "..." : isEditing ? t("submit") : t("publish")}
        </Button>
        {isEditing === true && isEditDirty === true && (
          <Button
            type="submit"
            name="intent"
            value="preview"
            variant="outline"
            disabled={isSubmitting || isNoteTooLong || mainPark !== undefined}
          >
            {t("saveAndPreview")}
          </Button>
        )}
        {!isEditing && (
          <Button
            type="submit"
            name="status"
            value="draft"
            variant="outline"
            disabled={isSubmitting || isNoteTooLong || mainPark !== undefined}
          >
            {t("saveDraft")}
          </Button>
        )}
        {isEditing && (
          <Button
            type="submit"
            name="status"
            value={status === "published" ? "draft" : "published"}
            variant="outline"
            disabled={isSubmitting}
          >
            {status === "published" ? t("withdraw") : t("publish")}
          </Button>
        )}
        {isEditing && (
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={isSubmitting}
          >
            {t("delete")}
          </Button>
        )}
        <button
          type="button"
          onClick={handleBack}
          className="text-sm text-muted-foreground underline hover:text-foreground"
        >
          {t("back")}
        </button>
      </div>
    </form>
  );
};
