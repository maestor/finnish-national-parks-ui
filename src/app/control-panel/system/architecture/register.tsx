"use client";
import { useState } from "react";
import { AdminTableFilters } from "@/components/admin/admin-table-filters";

type Entry = {
  id: string;
  title: string;
  reason: string;
  limit: string;
  owner: string;
  status: string;
  href: string;
};
export const Register = ({
  entries,
  labels,
}: {
  entries: Entry[];
  labels: Record<string, string>;
}) => {
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState("");
  const [status, setStatus] = useState("");
  const results = entries.filter(
    (e) =>
      (!owner || owner === e.owner) &&
      (!status || status === e.status) &&
      [e.title, e.reason, e.limit]
        .join(" ")
        .toLocaleLowerCase("fi")
        .includes(query.trim().toLocaleLowerCase("fi")),
  );
  const options = (field: "owner" | "status") =>
    [...new Set(["", ...entries.map((e) => e[field])])].map((value) => ({
      value,
      label: value || labels.all,
    }));
  return (
    <>
      <AdminTableFilters
        query={query}
        queryLabel={labels.search}
        queryPlaceholder={labels.search}
        onQueryChange={setQuery}
        resultCountLabel={labels.matches + " " + results.length}
        resetLabel={labels.reset}
        onReset={() => {
          setOwner("");
          setStatus("");
          setQuery("");
        }}
        selects={[
          {
            id: "domain",
            label: labels.domain,
            value: owner,
            onChange: setOwner,
            options: options("owner"),
          },
          {
            id: "state",
            label: labels.state,
            value: status,
            onChange: setStatus,
            options: options("status"),
          },
        ]}
      />
      <ul>
        {results.map((e) => (
          <li key={e.id}>
            <a className="inline-block py-3 text-link underline" href={e.href}>
              {e.title} · {e.owner} · {e.status}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
};
