// ==========================================================
// CORE: Pure Utilities (Storage Parsing, Escaping, Dates)
// ==========================================================

/** Safely parse a JSON string from localStorage, returning fallback on error. */
function safeParseJSON(raw, fallback) {
    if (!raw) return fallback;
    try {
        const parsed = JSON.parse(raw);
        return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (e) {
        return fallback;
    }
}

/** Escape HTML special characters before interpolating user/data strings into innerHTML. */
function escapeHTML(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/** Compute the Monday-anchored ISO date key (YYYY-MM-DD) for the current week. */
function getWeekKey() {
    const d = new Date();
    const diff = d.getDate() - d.getDay() + (d.getDay() === 0 ? -6 : 1);
    const mon = new Date(new Date(d).setDate(diff));
    return `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, "0")}-${String(mon.getDate()).padStart(2, "0")}`;
}
