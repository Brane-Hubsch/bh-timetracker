export type ImportPlatform =
    | 'clockify'
    | 'harvest'
    | 'toggl-track'
    | 'fortnox-tid'
    | 'tempo-timesheets'
    | 'quickbooks-time';

export type FortnoxImportMapping = {
    token: string;
    headers: { value: string; label: string }[];
    columns: Record<string, string>;
};

export type SkippedImportRow = {
    line: number;
    date: string | null;
    user: string | null;
    project: string | null;
    reason: string;
};

export type ImportPreview = {
    token: string;
    dateFormat: string;
    timezone: string;
    from: string | null;
    to: string | null;
    rows: number;
    importable: number;
    importableSeconds: number;
    /** Rows longer than 24 hours, split at midnight into one entry per day. */
    splitRows: number;
    /** Rows with a date and duration but no clock time. */
    dateOnlyRows: number;
    partiallyBillableRows: number;
    /** Rows without a project, skipped unless a project is chosen for them. */
    rowsWithoutProject: number;
    /** The project id chosen for rows without a project, or null to skip them. */
    projectForRowsWithoutProject: number | null;
    members: {
        key: string;
        email: string | null;
        sourceUserId: string | null;
        name: string;
        entries: number;
        seconds: number;
        memberId: number | null;
        matched: boolean;
    }[];
    projects: {
        key: string;
        name: string;
        client: string | null;
        isNew: boolean;
        isArchived: boolean;
        billable: boolean;
        entries: number;
        seconds: number;
        /** Hourly rate per member with time on the project; null when the viewer may not see rates. */
        rates: ImportRate[] | null;
    }[];
    /** The organization's currency, for the rate fields. */
    currency: string;
    /** Rows an earlier import created, which can get the new rates instead. */
    alreadyImported: number;
    newClients: string[];
    skipped: SkippedImportRow[];
    skippedCount: number;
    /** Skipped rows per reason, over all of them (the list above is capped). */
    skippedReasons: { reason: string; count: number }[];
};

/** A member's hourly rate on a project in the import preview (minor units). */
export type ImportRate = {
    memberId: number;
    name: string;
    avatar: string | null;
    entries: number;
    seconds: number;
    /** What the rate order gives. */
    defaultRate: number | null;
    /** The rate that applies (chosen or default). */
    rate: number | null;
};

export type ImportResult = {
    created: number;
    updated: number;
    seconds: number;
    clientsCreated: number;
    projectsCreated: number;
    from: string | null;
    to: string | null;
    skipped: SkippedImportRow[];
    skippedCount: number;
};

/** Preview of Clockify's project export: projects created, and how existing ones change. */
export type ProjectImportPreview = {
    token: string;
    projects: {
        key: string;
        name: string;
        client: string | null;
        isNew: boolean;
        archived: boolean;
        private: boolean;
        estimateSeconds: number | null;
        note: string | null;
        billable: boolean;
        /** Clockify's members that match active members. */
        members: string[];
        /** For existing projects: what the import changes. */
        changes: ('archive' | 'private' | 'note' | 'estimate' | 'members')[];
    }[];
    newCount: number;
    changedCount: number;
    newClients: string[];
    /** Member names in the file that match no active member. */
    unknownMembers: string[];
};

export type ProjectImportResult = {
    created: number;
    updated: number;
    clientsCreated: number;
};
