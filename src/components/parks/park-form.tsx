"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { CoordinateOverrideFields } from "@/components/location/coordinate-override-fields";
import { useSnackbar } from "@/components/providers/snackbar-provider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MarkdownEditor } from "@/components/ui/markdown-editor";
import { LONG_TEXTAREA_MAX_LENGTH } from "@/components/ui/textarea-with-counter";
import { apiFetch } from "@/lib/api";
import {
  type CoordinateInputValue,
  formatCoordinateInputValue,
  parseOptionalCoordinateInput,
} from "@/lib/location";
import type { ParkDetail, ParkUpdateRequest, ParkUpdateResponse } from "@/lib/parks";
import { revalidatePublicCache } from "@/lib/public-cache";
import { appRoutes, createPathWithSearchParams } from "@/lib/routes";

interface ParkFormProps {
  park: ParkDetail;
  linkedAreaSlugs?: string[];
}

interface ParkFormState {
  areaKm2: string;
  lengthKm: string;
  description: string;
  displayTypeName: string;
  establishmentYear: string;
  hasMagnet: boolean;
  locationLabel: string;
  markerPoint: CoordinateInputValue;
  name: string;
  parkUrl: string;
  postalCode: string;
  postalOffice: string;
  slug: string;
}

const INPUT_CLASS_NAME =
  "flex w-full rounded-xl border border-input bg-control px-3 py-2 text-sm ring-offset-background shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.06)]";

const createInitialState = (park: ParkDetail): ParkFormState => ({
  areaKm2: park.areaKm2 === null ? "" : String(park.areaKm2),
  lengthKm: park.lengthKm == null ? "" : String(park.lengthKm),
  description: park.description ?? "",
  displayTypeName: park.displayTypeName ?? "",
  establishmentYear: park.establishmentYear === null ? "" : String(park.establishmentYear),
  hasMagnet: park.hasMagnet,
  locationLabel: park.locationLabel,
  markerPoint: formatCoordinateInputValue(park.markerPoint),
  name: park.name,
  parkUrl: park.parkUrl ?? "",
  postalCode: park.postalCode ?? "",
  postalOffice: park.postalOffice ?? "",
  slug: park.slug,
});

const trimToNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

const parseOptionalNumber = (value: string): number | null => {
  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }

  return Number(trimmed);
};

const isFiniteNumber = (value: number | null): value is number =>
  value !== null && Number.isFinite(value);

export const ParkForm = ({ park, linkedAreaSlugs = [] }: ParkFormProps) => {
  const t = useTranslations("controlPanel.parks.edit.form");
  const { showSnackbar } = useSnackbar();
  const router = useRouter();
  const initialState = useMemo(() => createInitialState(park), [park]);
  const isNationalPark = park.category.slug === "national-park";
  const [formState, setFormState] = useState(initialState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isNavigationPending, startTransition] = useTransition();
  const isPending = isSubmitting || isNavigationPending;

  const isDescriptionTooLong = formState.description.length > LONG_TEXTAREA_MAX_LENGTH;

  const isDirty =
    formState.description !== initialState.description ||
    formState.areaKm2 !== initialState.areaKm2 ||
    formState.lengthKm !== initialState.lengthKm ||
    formState.displayTypeName !== initialState.displayTypeName ||
    formState.establishmentYear !== initialState.establishmentYear ||
    formState.hasMagnet !== initialState.hasMagnet ||
    formState.locationLabel !== initialState.locationLabel ||
    formState.markerPoint.lat !== initialState.markerPoint.lat ||
    formState.markerPoint.lon !== initialState.markerPoint.lon ||
    formState.parkUrl !== initialState.parkUrl ||
    formState.name !== initialState.name ||
    formState.postalCode !== initialState.postalCode ||
    formState.postalOffice !== initialState.postalOffice ||
    formState.slug !== initialState.slug;

  const setFieldValue = <Key extends keyof ParkFormState>(
    field: Key,
    value: ParkFormState[Key],
  ) => {
    setFormState((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleBack = () => {
    router.push(appRoutes.controlPanel.parks);
  };
  const hasNameError = errors.name !== undefined;
  const hasSlugError = errors.slug !== undefined;
  const hasAreaKm2Error = errors.areaKm2 !== undefined;
  const hasEstablishmentYearError = errors.establishmentYear !== undefined;
  const hasLocationLabelError = errors.locationLabel !== undefined;
  const hasMarkerPointError = errors.markerPoint !== undefined;
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrors({});

    const nextErrors: Record<string, string> = {};
    if (formState.name.trim() === "") {
      nextErrors.name = t("validation.nameRequired");
    }
    if (formState.slug.trim() === "") {
      nextErrors.slug = t("validation.slugRequired");
    }
    if (formState.locationLabel.trim() === "") {
      nextErrors.locationLabel = t("validation.locationRequired");
    }

    const parsedAreaKm2 = parseOptionalNumber(formState.areaKm2);
    if (formState.areaKm2.trim() !== "" && !isFiniteNumber(parsedAreaKm2)) {
      nextErrors.areaKm2 = t("validation.areaInvalid");
    }
    const parsedLengthKm = parseOptionalNumber(formState.lengthKm);

    const parsedEstablishmentYear = parseOptionalNumber(formState.establishmentYear);
    if (formState.establishmentYear.trim() !== "" && !Number.isInteger(parsedEstablishmentYear)) {
      nextErrors.establishmentYear = t("validation.establishedInvalid");
    }

    const parsedMarkerPoint = parseOptionalCoordinateInput(formState.markerPoint);
    if (parsedMarkerPoint.kind === "invalid") {
      nextErrors.markerPoint = t("validation.markerPointInvalid");
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (!isDirty || isDescriptionTooLong) {
      return;
    }

    const payload: ParkUpdateRequest = {};
    if (formState.description !== initialState.description) {
      payload.description = trimToNull(formState.description);
    }
    if (formState.name !== initialState.name) {
      payload.name = formState.name.trim();
    }
    if (formState.slug !== initialState.slug) {
      payload.slug = formState.slug.trim();
    }
    if (formState.locationLabel !== initialState.locationLabel) {
      payload.locationLabel = formState.locationLabel.trim();
    }
    if (formState.displayTypeName !== initialState.displayTypeName) {
      payload.displayTypeName = trimToNull(formState.displayTypeName);
    }
    if (formState.parkUrl !== initialState.parkUrl) {
      payload.parkUrl = trimToNull(formState.parkUrl);
    }
    if (formState.postalOffice !== initialState.postalOffice) {
      payload.postalOffice = trimToNull(formState.postalOffice);
    }
    if (formState.postalCode !== initialState.postalCode) {
      payload.postalCode = trimToNull(formState.postalCode);
    }
    if (formState.areaKm2 !== initialState.areaKm2) {
      payload.areaKm2 = parsedAreaKm2;
    }
    if (formState.lengthKm !== initialState.lengthKm) {
      payload.lengthKm = parsedLengthKm;
    }
    if (formState.establishmentYear !== initialState.establishmentYear) {
      payload.establishmentYear = parsedEstablishmentYear;
    }
    if (!isNationalPark && formState.hasMagnet !== initialState.hasMagnet) {
      payload.hasMagnet = formState.hasMagnet;
    }
    if (
      formState.markerPoint.lat !== initialState.markerPoint.lat ||
      formState.markerPoint.lon !== initialState.markerPoint.lon
    ) {
      payload.markerPoint = parsedMarkerPoint.kind === "value" ? parsedMarkerPoint.value : null;
    }

    setIsSubmitting(true);

    try {
      const updatedPark = await apiFetch<ParkUpdateResponse>(`/api/parks/${park.slug}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });

      const slugs = [...new Set([park.slug, updatedPark.slug, ...linkedAreaSlugs])];
      const refreshResults = await Promise.all(
        slugs.map((parkSlug) => revalidatePublicCache({ parkSlug, expireImmediately: true })),
      );
      const linkedRefreshFailed =
        updatedPark.mainPark !== undefined &&
        !(await revalidatePublicCache({
          parkSlug: updatedPark.mainPark.slug,
          refreshTripDetails: park.name !== updatedPark.name || park.slug !== updatedPark.slug,
          expireImmediately: true,
        }));
      const refreshFailed = linkedRefreshFailed || !refreshResults.every(Boolean);

      startTransition(() => {
        router.replace(
          createPathWithSearchParams(appRoutes.controlPanel.parkEdit(updatedPark.slug), {
            updated: 1,
            refreshFailed: refreshFailed ? 1 : null,
            previousSlug: refreshFailed && updatedPark.slug !== park.slug ? park.slug : null,
            linkedMainSlug: linkedRefreshFailed ? updatedPark.mainPark?.slug : null,
          }),
        );
        router.refresh();
      });
    } catch (error) {
      showSnackbar({
        message: error instanceof Error ? error.message : String(error),
        tone: "error",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 max-w-3xl space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="park-name" required>
            {t("nameLabel")}
          </Label>
          <input
            id="park-name"
            type="text"
            value={formState.name}
            onChange={(event) => setFieldValue("name", event.target.value)}
            className={`${INPUT_CLASS_NAME} h-10`}
          />
          {hasNameError && <p className="text-sm text-destructive">{errors.name}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="park-slug" required>
            {t("slugLabel")}
          </Label>
          <input
            id="park-slug"
            type="text"
            value={formState.slug}
            onChange={(event) => setFieldValue("slug", event.target.value)}
            className={`${INPUT_CLASS_NAME} h-10`}
          />
          {hasSlugError && <p className="text-sm text-destructive">{errors.slug}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="park-display-type">{t("displayTypeNameLabel")}</Label>
          <input
            id="park-display-type"
            type="text"
            value={formState.displayTypeName}
            onChange={(event) => setFieldValue("displayTypeName", event.target.value)}
            className={`${INPUT_CLASS_NAME} h-10`}
            placeholder={t("displayTypeNamePlaceholder")}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="park-url">{t("parkUrlLabel")}</Label>
          <input
            id="park-url"
            type="url"
            value={formState.parkUrl}
            onChange={(event) => setFieldValue("parkUrl", event.target.value)}
            className={`${INPUT_CLASS_NAME} h-10`}
            placeholder="https://"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="park-area">{t("areaLabel")}</Label>
          <input
            id="park-area"
            type="number"
            inputMode="decimal"
            step="0.1"
            value={formState.areaKm2}
            onChange={(event) => setFieldValue("areaKm2", event.target.value)}
            className={`${INPUT_CLASS_NAME} h-10`}
          />
          {hasAreaKm2Error && <p className="text-sm text-destructive">{errors.areaKm2}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="park-length">{t("lengthLabel")}</Label>
          <input
            id="park-length"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={formState.lengthKm}
            onChange={(event) => setFieldValue("lengthKm", event.target.value)}
            className={`${INPUT_CLASS_NAME} h-10`}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="park-established">{t("establishedLabel")}</Label>
          <input
            id="park-established"
            type="number"
            inputMode="numeric"
            step="1"
            value={formState.establishmentYear}
            onChange={(event) => setFieldValue("establishmentYear", event.target.value)}
            className={`${INPUT_CLASS_NAME} h-10`}
          />
          {hasEstablishmentYearError && (
            <p className="text-sm text-destructive">{errors.establishmentYear}</p>
          )}
        </div>

        <div className="space-y-3 md:col-span-2">
          <div className="rounded-panel border border-border bg-control px-4 py-4 shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.45)] dark:shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.06)]">
            <div className="flex items-start gap-3">
              <input
                id="park-has-magnet"
                type="checkbox"
                checked={isNationalPark ? true : formState.hasMagnet}
                disabled={isPending || isNationalPark}
                onChange={(event) => setFieldValue("hasMagnet", event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border text-link focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="space-y-1">
                <Label htmlFor="park-has-magnet">{t("hasMagnetLabel")}</Label>
                {isNationalPark && (
                  <p className="text-sm text-muted-foreground">{t("hasMagnetNationalParkHint")}</p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="park-location" required>
            {t("locationLabel")}
          </Label>
          <input
            id="park-location"
            type="text"
            value={formState.locationLabel}
            onChange={(event) => setFieldValue("locationLabel", event.target.value)}
            className={`${INPUT_CLASS_NAME} h-10`}
          />
          {hasLocationLabelError && (
            <p className="text-sm text-destructive">{errors.locationLabel}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="park-postal-code">{t("postalCodeLabel")}</Label>
          <input
            id="park-postal-code"
            type="text"
            inputMode="numeric"
            value={formState.postalCode}
            onChange={(event) => setFieldValue("postalCode", event.target.value)}
            className={`${INPUT_CLASS_NAME} h-10`}
            placeholder={t("postalCodePlaceholder")}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="park-postal-office">{t("postalOfficeLabel")}</Label>
          <input
            id="park-postal-office"
            type="text"
            value={formState.postalOffice}
            onChange={(event) => setFieldValue("postalOffice", event.target.value)}
            className={`${INPUT_CLASS_NAME} h-10`}
          />
        </div>

        <div className="space-y-2 md:col-span-2">
          <CoordinateOverrideFields
            clearButtonLabel={t("clearMarkerPoint")}
            coordinate={formState.markerPoint}
            description={t("markerPointDescription")}
            errorMessage={hasMarkerPointError ? errors.markerPoint : undefined}
            inputClassName={INPUT_CLASS_NAME}
            latitudeInputId="park-marker-point-lat"
            latitudeLabel={t("markerPointLatitudeLabel")}
            longitudeInputId="park-marker-point-lon"
            longitudeLabel={t("markerPointLongitudeLabel")}
            onCoordinateChange={(markerPoint) => setFieldValue("markerPoint", markerPoint)}
            searchInputId="park-marker-point-search"
            searchLabel={t("markerPointSearchLabel")}
            searchPlaceholder={t("markerPointSearchPlaceholder")}
          />
        </div>
      </div>

      <MarkdownEditor
        id="park-description"
        label={t("descriptionLabel")}
        description={t("descriptionHelp")}
        placeholder={t("descriptionPlaceholder")}
        value={formState.description}
        onValueChange={(value) => setFieldValue("description", value)}
        inputClassName={INPUT_CLASS_NAME}
      />

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={isPending || !isDirty || isDescriptionTooLong}>
          {isPending ? "..." : t("submit")}
        </Button>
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
