import { Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment.development';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class TransferService {

  baseUrl: string = environment.apiUrl;

  constructor(private http: HttpClient) {}

  SubmitTransfer(payload: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/TransferDetails/SubmitTransfer`, payload);
  }

  GetAllTrasferTypes(): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/TransferDetails/GetAllTransferType`);
  }
  
  GetTransferPropertyVerification(userId: string, searchCode: string, districtId: string, branchId: number, mandiId: number): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/TransferDetails/GetTransferPropertyVerification?userId=${userId}&searchCode=${searchCode}&districtId=${districtId}&branchId=${branchId}&mandiId=${mandiId}`);
  }

  VerifyByClerkForTransfer(payload: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/TransferDetails/VerifyByClerkForTransferProperty`, payload);
  }

  GetTransferPropertyDocuments(applicantId: string, documentCategoryId?: number): Observable<any> {
    let url = `${this.baseUrl}/TransferDetails/GetDocumentsByApplicantId?applicantId=${encodeURIComponent(applicantId)}`;
    if (documentCategoryId !== undefined && documentCategoryId !== null) {
      url += `&documentCategoryId=${documentCategoryId}`;
    }
    return this.http.get<any>(url);
  }

  TransferSlotBooking(payload: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/TransferDetails/TransferSlotAsync`, payload);
  }
}
