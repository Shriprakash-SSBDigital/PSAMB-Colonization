import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { environment } from '../../../../environments/environment.development';

export interface RequiredDocument {
  documentTypeId: number;
  documentCategoryId?: number;
  label: string;
  description?: string;
  isRequired: boolean;
  sampleDocumentUrl?: string | null;
  allowedExtensions: string[];
  maxFileSize: number;
}

const DEFAULT_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
const DEFAULT_MAX_FILE_SIZE = 5 * 1024 * 1024;

const SERVICE_DOCUMENTS_FALLBACK: Record<number, RequiredDocument[]> = {
  1: [
    { documentTypeId: 1, documentCategoryId: 4, label: 'Allotment Letter', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 2, documentCategoryId: 4, label: 'Last Payment Receipt', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
  2: [
    { documentTypeId: 1, documentCategoryId: 4, label: 'Allotment Letter', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 3, documentCategoryId: 4, label: 'No Due Certificate (NDC)', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 5, documentCategoryId: 4, label: 'Conveyance Deed', isRequired: false, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 1, documentCategoryId: 2, label: 'Allottee Identity Proof (Aadhaar / PAN)', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 9, documentCategoryId: 4, label: 'Affidavit / Indemnity Bond for Permission to Sell', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
  3: [
    { documentTypeId: 1, documentCategoryId: 4, label: 'Allotment Letter', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 2, documentCategoryId: 4, label: 'All Instalment Payment Receipts', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 1, documentCategoryId: 2, label: 'Identity Proof of Allottee', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
  4: [
    { documentTypeId: 1, documentCategoryId: 4, label: 'Allotment Letter', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 3, documentCategoryId: 4, label: 'No Due Certificate', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 10, documentCategoryId: 4, label: 'Bank Sanction / Loan Offer Letter', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 11, documentCategoryId: 4, label: 'Allottee Request & Undertaking for Mortgage', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
  5: [
    { documentTypeId: 1, documentCategoryId: 4, label: 'Allotment Letter', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 12, documentCategoryId: 4, label: 'Bank No Objection / Loan Closure Certificate', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 13, documentCategoryId: 4, label: 'Copy of Earlier Mortgage Permission', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
  6: [
    { documentTypeId: 6, documentCategoryId: 4, label: 'Registered Sale Deed', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 1, documentCategoryId: 4, label: 'Allotment Letter / Previous Transfer Order', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 3, documentCategoryId: 4, label: 'No Due Certificate', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 1, documentCategoryId: 2, label: 'Purchaser Identity & Address Proof', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 14, documentCategoryId: 4, label: 'Permission to Sell Letter', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
  7: [
    { documentTypeId: 15, documentCategoryId: 4, label: 'Registered Family Settlement / Gift / Release Deed', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 1, documentCategoryId: 4, label: 'Allotment Letter', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 3, documentCategoryId: 4, label: 'No Due Certificate', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 16, documentCategoryId: 4, label: 'Relationship Proof / Family Tree Affidavit', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 1, documentCategoryId: 2, label: 'Transferee Identity Proof', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
  8: [
    { documentTypeId: 1, documentCategoryId: 4, label: 'Original Allotment Letter', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 17, documentCategoryId: 4, label: 'Agreement to Sell / Transfer Application', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 2, documentCategoryId: 4, label: 'Up-to-date Payment Receipts', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 1, documentCategoryId: 2, label: 'Transferor & Transferee Identity Proofs', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 18, documentCategoryId: 4, label: 'Indemnity Bond & Affidavit', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
  9: [
    { documentTypeId: 19, documentCategoryId: 4, label: 'Death Certificate of Allottee', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 20, documentCategoryId: 4, label: 'Registered Will', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 8, documentCategoryId: 4, label: 'Legal Heir Certificate', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 1, documentCategoryId: 4, label: 'Allotment Letter', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 1, documentCategoryId: 2, label: 'Beneficiary Identity Proof', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
  10: [
    { documentTypeId: 19, documentCategoryId: 4, label: 'Death Certificate of Allottee', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 21, documentCategoryId: 4, label: 'Unregistered Will', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 8, documentCategoryId: 4, label: 'Legal Heir Certificate', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 22, documentCategoryId: 4, label: 'NOC / Relinquishment Deed from Other Legal Heirs', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 23, documentCategoryId: 4, label: 'Public Notice / Newspaper Publication Copy', isRequired: false, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
  11: [
    { documentTypeId: 19, documentCategoryId: 4, label: 'Death Certificate of Allottee', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 8, documentCategoryId: 4, label: 'Legal Heir / Succession Certificate', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 22, documentCategoryId: 4, label: 'Relinquishment Deed / NOC from All Legal Heirs', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 1, documentCategoryId: 4, label: 'Allotment Letter', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 18, documentCategoryId: 4, label: 'Indemnity Bond & Affidavit', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
  12: [
    { documentTypeId: 1, documentCategoryId: 4, label: 'Allotment Letter', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 24, documentCategoryId: 4, label: 'Proposed Site Plan / Architectural Drawing', isRequired: true, allowedExtensions: ['.pdf'], maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 3, documentCategoryId: 4, label: 'No Due Certificate', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
    { documentTypeId: 1, documentCategoryId: 2, label: 'Allottee Identity Proof', isRequired: true, allowedExtensions: DEFAULT_EXTENSIONS, maxFileSize: DEFAULT_MAX_FILE_SIZE },
  ],
};

@Injectable({
  providedIn: 'root',
})
export class CitizenServiceApi {
  private readonly baseUrl = environment.apiUrl;

  constructor(private readonly http: HttpClient) {}

  getServiceDocuments(serviceId: number): Observable<RequiredDocument[]> {
    return this.http
      .get<any>(`${this.baseUrl}/Common/GetServiceDocuments`, {
        params: { serviceId: String(serviceId) },
      })
      .pipe(
        map((response) => {
          const rows = this.extractRows(response);
          if (rows.length > 0) {
            return rows.map((item, idx) => this.normalizeDocument(item, idx));
          }
          return this.getFallbackDocuments(serviceId);
        }),
        catchError(() => of(this.getFallbackDocuments(serviceId)))
      );
  }

  getFallbackDocuments(serviceId: number): RequiredDocument[] {
    return (SERVICE_DOCUMENTS_FALLBACK[serviceId] ?? []).map((doc) => ({
      ...doc,
      allowedExtensions: [...doc.allowedExtensions],
    }));
  }

  private extractRows(response: any): any[] {
    if (Array.isArray(response)) {
      return response;
    }
    if (Array.isArray(response?.data)) {
      return response.data;
    }
    if (Array.isArray(response?.documents)) {
      return response.documents;
    }
    if (Array.isArray(response?.data?.documents)) {
      return response.data.documents;
    }
    return [];
  }

  private normalizeDocument(raw: any, index: number): RequiredDocument {
    const rawExtensions =
      raw?.allowedExtensions ?? raw?.AllowedExtensions ?? raw?.acceptedFormats ?? raw?.extensions;

    const allowedExtensions = this.parseExtensions(rawExtensions);
    const maxFileSize = Number(
      raw?.maxFileSize ?? raw?.MaxFileSize ?? raw?.maxSizeBytes ?? DEFAULT_MAX_FILE_SIZE
    );

    return {
      documentTypeId: Number(
        raw?.documentTypeId ?? raw?.DocumentTypeId ?? raw?.id ?? raw?.documentId ?? index + 1
      ),
      documentCategoryId: Number(
        raw?.documentCategoryId ?? raw?.DocumentCategoryId ?? 4
      ),
      label: String(
        raw?.label ??
          raw?.Label ??
          raw?.documentLabel ??
          raw?.documentName ??
          raw?.DocumentName ??
          raw?.name ??
          `Document ${index + 1}`
      ).trim(),
      description: raw?.description ?? raw?.Description ?? undefined,
      isRequired: Boolean(raw?.isRequired ?? raw?.IsRequired ?? raw?.mandatory ?? true),
      sampleDocumentUrl:
        raw?.sampleDocumentUrl ?? raw?.SampleDocumentUrl ?? raw?.sampleUrl ?? null,
      allowedExtensions,
      maxFileSize: Number.isFinite(maxFileSize) && maxFileSize > 0 ? maxFileSize : DEFAULT_MAX_FILE_SIZE,
    };
  }

  private parseExtensions(raw: unknown): string[] {
    if (Array.isArray(raw) && raw.length > 0) {
      return raw
        .map((ext) => String(ext).trim().toLowerCase())
        .filter(Boolean)
        .map((ext) => (ext.startsWith('.') ? ext : `.${ext}`));
    }
    if (typeof raw === 'string' && raw.trim()) {
      return raw
        .split(',')
        .map((ext) => ext.trim().toLowerCase())
        .filter(Boolean)
        .map((ext) => (ext.startsWith('.') ? ext : `.${ext}`));
    }
    return [...DEFAULT_EXTENSIONS];
  }
}
