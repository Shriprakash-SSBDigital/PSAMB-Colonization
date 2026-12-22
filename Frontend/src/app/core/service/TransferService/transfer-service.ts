import { Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment.development';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type TransferApprovalRole =
  | 'Clerk'
  | 'Senior Assistant'
  | 'SO'
  | 'Superintendent'
  | 'Director';

export const TRANSFER_APPROVAL_HIERARCHY: readonly TransferApprovalRole[] = [
  'Clerk',
  'Senior Assistant',
  'SO',
  'Superintendent',
  'Director',
];

export const TRANSFER_STATUS_ID = {
  PENDING_WITH_CLERK: 1,
  PENDING_WITH_SENIOR_ASSISTANT: 2,
  PENDING_WITH_SO: 3,
  PENDING_WITH_SUPERINTENDENT: 4,
  PENDING_WITH_DIRECTOR: 5,
  APPROVED_BY_DIRECTOR: 6,
  OBJECTION_SENT_BACK: 7,
  REJECTED: 8,
} as const;

export interface TransferWorkflowState {
  statusId: number;
  pendingRole: TransferApprovalRole | 'User' | null;
  previousRole: TransferApprovalRole | 'User' | null;
  nextRole: TransferApprovalRole | 'Final Approval' | null;
  statusLabel: string;
  badgeClass: string;
  canCurrentUserAct: boolean;
  isFinalState: boolean;
  isObjection: boolean;
}

export function getLoggedInUserRoles(): string[] {
  const roles: string[] = [];
  const pushRole = (val: unknown) => {
    if (Array.isArray(val)) {
      val.forEach(pushRole);
    } else if (typeof val === 'string' && val.trim()) {
      roles.push(val.trim());
    }
  };

  try {
    const token = sessionStorage.getItem('token');
    if (token) {
      const payload = JSON.parse(atob(token.split('.')[1]));
      pushRole(
        payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ??
        payload['role'] ??
        payload['Role'] ??
        payload['roles'] ??
        payload['Roles']
      );
    }
  } catch {
    // ignore malformed token
  }

  try {
    const menus = sessionStorage.getItem('cp_menus');
    if (menus) {
      const parsed = JSON.parse(menus);
      pushRole(parsed?.profile?.roles ?? parsed?.roles ?? parsed?.role);
    }
  } catch {
    // ignore malformed cp_menus
  }

  try {
    const session = sessionStorage.getItem('cp_session');
    if (session) {
      const parsed = JSON.parse(session);
      pushRole(parsed?.roles ?? parsed?.role ?? parsed?.userRole);
    }
  } catch {
    // ignore malformed cp_session
  }

  pushRole(sessionStorage.getItem('role'));
  return Array.from(new Set(roles));
}

export function normalizeTransferApprovalRole(rawRole: string): TransferApprovalRole | null {
  const normalized = rawRole.trim().toLowerCase().replace(/_/g, ' ');
  if (normalized.includes('clerk')) return 'Clerk';
  if (normalized.includes('senior assistant')) return 'Senior Assistant';
  if (normalized === 'so' || normalized.includes('section officer')) return 'SO';
  if (normalized.includes('superintendent')) return 'Superintendent';
  if (normalized.includes('director')) return 'Director';
  return null;
}

export function getLoggedInApprovalRoles(): TransferApprovalRole[] {
  const mapped = getLoggedInUserRoles()
    .map(normalizeTransferApprovalRole)
    .filter((r): r is TransferApprovalRole => r !== null);
  return Array.from(new Set(mapped));
}

export function getTransferStageIndex(role: TransferApprovalRole): number {
  return TRANSFER_APPROVAL_HIERARCHY.indexOf(role);
}

  // Resolves the current workflow state from the status ID and logged-in roles.
export function resolveTransferWorkflowState(
  rawStatusId: number | string | null | undefined,
  statusName?: string | null,
  loggedInRoles: TransferApprovalRole[] = getLoggedInApprovalRoles(),
  statusMasterNames?: Record<number, string>
): TransferWorkflowState {
  let statusId = Number(rawStatusId);
  if (!Number.isFinite(statusId) || rawStatusId === null || rawStatusId === undefined || rawStatusId === '') {
    const s = (statusName || '').toLowerCase();
    if (s.includes('reject') && !s.includes('objection')) statusId = TRANSFER_STATUS_ID.REJECTED;
    else if (s.includes('objection') || s.includes('sendback')) statusId = TRANSFER_STATUS_ID.OBJECTION_SENT_BACK;
    else if (s.includes('director')) statusId = TRANSFER_STATUS_ID.APPROVED_BY_DIRECTOR;
    else if (s.includes('superintendent')) statusId = TRANSFER_STATUS_ID.PENDING_WITH_DIRECTOR;
    else if (s.includes('so')) statusId = TRANSFER_STATUS_ID.PENDING_WITH_SUPERINTENDENT;
    else if (s.includes('senior assistant')) statusId = TRANSFER_STATUS_ID.PENDING_WITH_SO;
    else if (s.includes('clerk')) statusId = TRANSFER_STATUS_ID.PENDING_WITH_SENIOR_ASSISTANT;
    else statusId = TRANSFER_STATUS_ID.PENDING_WITH_CLERK;
  }

  let pendingRole: TransferApprovalRole | 'User' | null = null;
  let previousRole: TransferApprovalRole | 'User' | null = null;
  let nextRole: TransferApprovalRole | 'Final Approval' | null = null;
  let statusLabel = 'Pending';
  let badgeClass = 'bg-warning-subtle text-warning-emphasis';
  let isFinalState = false;
  let isObjection = false;
  let isReturnedToClerk = false;

  switch (statusId) {
    case TRANSFER_STATUS_ID.PENDING_WITH_CLERK:
      pendingRole = 'Clerk';
      previousRole = 'User';
      nextRole = 'Senior Assistant';
      statusLabel = 'Pending with Clerk';
      break;
    case TRANSFER_STATUS_ID.PENDING_WITH_SENIOR_ASSISTANT:
      pendingRole = 'Senior Assistant';
      previousRole = 'Clerk';
      nextRole = 'SO';
      statusLabel = 'Approved by Clerk · Pending with Senior Assistant';
      break;
    case TRANSFER_STATUS_ID.PENDING_WITH_SO:
      pendingRole = 'SO';
      previousRole = 'Senior Assistant';
      nextRole = 'Superintendent';
      statusLabel = 'Approved by Senior Assistant · Pending with SO';
      break;
    case TRANSFER_STATUS_ID.PENDING_WITH_SUPERINTENDENT:
      pendingRole = 'Superintendent';
      previousRole = 'SO';
      nextRole = 'Director';
      statusLabel = 'Approved by SO · Pending with Superintendent';
      break;
    case TRANSFER_STATUS_ID.PENDING_WITH_DIRECTOR:
      pendingRole = 'Director';
      previousRole = 'Superintendent';
      nextRole = 'Final Approval';
      statusLabel = 'Approved by Superintendent · Pending with Director';
      break;
    case TRANSFER_STATUS_ID.APPROVED_BY_DIRECTOR:
      pendingRole = null;
      previousRole = 'Director';
      nextRole = null;
      statusLabel = 'Approved by Director';
      badgeClass = 'bg-success-subtle text-success';
      isFinalState = true;
      break;
    case TRANSFER_STATUS_ID.OBJECTION_SENT_BACK:
      isReturnedToClerk = loggedInRoles.includes('Clerk');
      pendingRole = isReturnedToClerk ? 'Clerk' : 'User';
      previousRole = isReturnedToClerk ? 'User' : null;
      nextRole = isReturnedToClerk ? 'Senior Assistant' : 'Clerk';
      statusLabel = 'Objection';
      badgeClass = 'bg-danger-subtle text-danger';
      isObjection = true;
      break;
    case TRANSFER_STATUS_ID.REJECTED:
      pendingRole = null;
      previousRole = null;
      nextRole = null;
      statusLabel = 'Rejected';
      badgeClass = 'bg-danger-subtle text-danger';
      isFinalState = true;
      isObjection = true;
      break;
    default:
      pendingRole = 'Clerk';
      previousRole = 'User';
      nextRole = 'Senior Assistant';
      statusLabel = 'Pending';
      break;
  }

  const masterLabel = statusMasterNames?.[statusId];
  if (masterLabel && masterLabel.trim()) {
    statusLabel = masterLabel.trim();
  }

  const canCurrentUserAct =
    !isFinalState &&
    pendingRole !== null &&
    pendingRole !== 'User' &&
    loggedInRoles.includes(pendingRole) &&
    (!isObjection || isReturnedToClerk);

  return {
    statusId,
    pendingRole,
    previousRole,
    nextRole,
    statusLabel,
    badgeClass,
    canCurrentUserAct,
    isFinalState,
    isObjection,
  };
}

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

  GetTransferPropertyDocuments(applicantId: number | string, transferId: number | string, documentCategoryId?: number): Observable<any> {
    let url = `${this.baseUrl}/TransferDetails/GetDocumentsByApplicantId?applicantId=${encodeURIComponent(String(applicantId))}&transferId=${encodeURIComponent(String(transferId))}`;
    if (documentCategoryId !== undefined && documentCategoryId !== null) {
      url += `&documentCategoryId=${documentCategoryId}`;
    }
    return this.http.get<any>(url);
  }

  TransferSlotBooking(payload: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/TransferDetails/TransferSlotAsync`, payload);
  }
}
