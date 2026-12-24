import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface FileUploadPayload {
  file: File;
  documentCategoryId: number;
  documentTypeId: number;
  documentNumber: string;
  isTransfer?: boolean;
  sessionId: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class FileService {
  baseUrl: string = environment.apiUrl;

  constructor(private http: HttpClient) { }

    // DocumentCategoryId:
    //   1 = Upload Your Photo
    //   2 = Identification Document
    //   3 = Address Document
    //   4 = Property Document
   
    // DocumentTypeId (Category 2 – Identification):
    //   1 = Aadhaar Card, 2 = Voter Card, 3 = Passport, 4 = Other Gov. Photo ID, 5 = PAN Card
   
    // DocumentTypeId (Category 3 – Address):
    //   1 = Aadhaar Card, 2 = Passport, 3 = Electricity Bill, 4 = Water Bill, 5 = Rent Agreement, 6 = Registry Deed
    // DocumentTypeId (Category 1 – Photo): pass 0

    // DocumentTypeId (Category 4 – Property Document):
    //   1 = Allotment Letter, 2 = Last Payment Receipt, 3 = No Due Certificate, 4 = B.Form,
    //   5 = Conveyance Deed, 6 = Sale Deed, 7 = Transfer Order, 8 = Legal Heir Certificate
   
  UploadFile(payload: FileUploadPayload): Observable<any> {
    const formData = new FormData();
    formData.append('File', payload.file, payload.file.name);
    formData.append('DocumentCategoryId', String(payload.documentCategoryId));
    formData.append('DocumentTypeId', String(payload.documentTypeId));
    formData.append('DocumentNumber', payload.documentNumber);
    formData.append('IsTransfer', String(payload.isTransfer ?? false));
    formData.append('SessionId', this.resolveSessionId(payload.sessionId));
    return this.http.post<any>(`${this.baseUrl}/File/upload`, formData);
  }

  private resolveSessionId(sessionId: string | null | undefined): string {
    const providedSessionId = String(sessionId ?? '').trim();
    if (providedSessionId) {
      return providedSessionId;
    }

    try {
      const session = JSON.parse(sessionStorage.getItem('cp_session') || '{}');
      const userId = session?.userId ?? session?.id;
      if (userId !== undefined && userId !== null && String(userId).trim()) {
        return String(userId).trim();
      }
    } catch {
      // Continue to other stored user ID sources.
    }

    try {
      const token = sessionStorage.getItem('token');
      if (token) {
        const claims = JSON.parse(atob(token.split('.')[1]));
        const userId = claims?.nameid ?? claims?.sub ?? claims?.UserId ?? claims?.userId ?? claims?.IdentityUserId ?? claims?.id;
        if (userId !== undefined && userId !== null && String(userId).trim()) {
          return String(userId).trim();
        }
      }
    } catch {
      // Continue to session storage fallbacks.
    }

    return (sessionStorage.getItem('userId') || sessionStorage.getItem('registered_user_id') || '').trim();
  }
}

