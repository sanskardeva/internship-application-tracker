export interface SpreadsheetMetadata {
  sheets?: Array<{ properties?: { title?: string } }>;
}

export interface ValueRange {
  values?: unknown[][];
}

export class GoogleSheetsApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

type Fetcher = typeof fetch;

export class GoogleSheetsClient {
  constructor(private readonly token: string, private readonly fetcher: Fetcher = globalThis.fetch.bind(globalThis)) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await this.fetcher(`https://sheets.googleapis.com/v4/${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json", ...init?.headers }
    });
    if (!response.ok) {
      let detail = "";
      try {
        const body = await response.json() as { error?: { message?: string } };
        detail = body.error?.message ?? "";
      } catch {
        // Google may return a non-JSON proxy or network error page.
      }
      throw new GoogleSheetsApiError(detail || `Google Sheets request failed (${response.status}).`, response.status);
    }
    return response.json() as Promise<T>;
  }

  getMetadata(spreadsheetId: string): Promise<SpreadsheetMetadata> {
    return this.request(`spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`);
  }

  getValues(spreadsheetId: string, range: string, render: "FORMATTED_VALUE" | "FORMULA" = "FORMATTED_VALUE"): Promise<ValueRange> {
    return this.request(`spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?majorDimension=ROWS&valueRenderOption=${render}`);
  }

  updateValues(spreadsheetId: string, range: string, row: string[]): Promise<{ updatedRows?: number }> {
    return this.request(
      `spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
      { method: "PUT", body: JSON.stringify({ majorDimension: "ROWS", values: [row] }) }
    );
  }
}
