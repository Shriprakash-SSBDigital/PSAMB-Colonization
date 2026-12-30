import { Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment.development';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type TransferApprovalRole =
  | 'Clerk'
  | 'Senior Assistant'
  | 'SO'
  | 'Superintendent'
  | 'Deputy Director';

export const TRANSFER_APPROVAL_HIERARCHY: readonly TransferApprovalRole[] = [
  'Clerk',
  'Senior Assistant',
  'SO',
  'Superintendent',
  'Deputy Director',
];

// Matches actual backend status transitions in Backend/Services/Implementations/TransferDetailsService.cs:
//   SubmitTransferAsync                -> 1 (Pending with Clerk)
//   Clerk approve                      -> 2 (Pending with Senior Assistant)
//   Senior Assistant approve           -> 3 (Pending with SO)
//   SO approve                         -> 9 (Pending with Superintendent)
//   Superintendent approve             -> 4 (Pending with Deputy Director)
//   Deputy Director approve            -> 5 (Approved by Deputy Director; backend guard currently checks Status == 4)
//   Any role sendback (objection)      -> 7 (Objection / Sent Back)
//   SA/SO/Supt/DD reject               -> 8 (Rejected)
export const TRANSFER_STATUS_ID = {
  PENDING_WITH_CLERK: 1,
  PENDING_WITH_SENIOR_ASSISTANT: 2,
  PENDING_WITH_SO: 3,
  PENDING_WITH_SUPERINTENDENT: 9,
  PENDING_WITH_DEPUTY_DIRECTOR: 4,
  APPROVED_BY_DEPUTY_DIRECTOR: 5,
  OBJECTION_SENT_BACK: 7,
  REJECTED: 8,
} as const;

export interface TransferWorkflowContext {
  roleName?: string | null;
  modifiedUserName?: string | null;
  label?: string | null;
}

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
  if (!normalized) return null;
  if (normalized.includes('clerk')) return 'Clerk';
  if (normalized.includes('senior assistant')) return 'Senior Assistant';
  if (normalized === 'so' || normalized.includes('section officer')) return 'SO';
  if (normalized.includes('superintendent')) return 'Superintendent';
  if (normalized.includes('deputy director')) return 'Deputy Director';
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

//   Clerk -> User
//   Senior Assistant -> Clerk
//   SO -> Senior Assistant
//   Superintendent -> SO
//   Deputy Director -> Superintendent
export function getPreviousTransferRole(role: TransferApprovalRole): TransferApprovalRole | 'User' {
  const idx = getTransferStageIndex(role);
  if (idx <= 0) return 'User';
  return TRANSFER_APPROVAL_HIERARCHY[idx - 1];
}

//  Returns the next level in the hierarchy for forward approval:
//    Clerk -> Senior Assistant
//    Senior Assistant -> SO
//    SO -> Superintendent
//    Superintendent -> Deputy Director
//    Deputy Director -> null (end of current supported hierarchy)
export function getNextTransferRole(role: TransferApprovalRole): TransferApprovalRole | null {
  const idx = getTransferStageIndex(role);
  if (idx < 0 || idx >= TRANSFER_APPROVAL_HIERARCHY.length - 1) return null;
  return TRANSFER_APPROVAL_HIERARCHY[idx + 1];
}


//   Resolves the current workflow state strictly from the backend status ID,
export function resolveTransferWorkflowState(
  rawStatusId: number | string | null | undefined,
  statusName?: string | null,
  loggedInRoles: TransferApprovalRole[] = getLoggedInApprovalRoles(),
  statusMasterNames?: Record<number, string>,
  context?: TransferWorkflowContext
): TransferWorkflowState {
  let statusId = Number(rawStatusId);
  if (!Number.isFinite(statusId) || rawStatusId === null || rawStatusId === undefined || rawStatusId === '') {
    const s = (statusName || '').toLowerCase();
    if (s.includes('reject') && !s.includes('objection')) statusId = TRANSFER_STATUS_ID.REJECTED;
    else if (s.includes('objection') || s.includes('sendback') || s.includes('send back')) statusId = TRANSFER_STATUS_ID.OBJECTION_SENT_BACK;
    else if (s.includes('deputy director')) statusId = TRANSFER_STATUS_ID.APPROVED_BY_DEPUTY_DIRECTOR;
    else if (s.includes('superintendent')) statusId = TRANSFER_STATUS_ID.PENDING_WITH_DEPUTY_DIRECTOR;
    else if (s.includes('section officer') || /\bso\b/.test(s)) statusId = TRANSFER_STATUS_ID.PENDING_WITH_SUPERINTENDENT;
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
      nextRole = 'Deputy Director';
      statusLabel = 'Approved by SO · Pending with Superintendent';
      break;
    case TRANSFER_STATUS_ID.PENDING_WITH_DEPUTY_DIRECTOR:
      pendingRole = 'Deputy Director';
      previousRole = 'Superintendent';
      nextRole = null;
      statusLabel = 'Approved by Superintendent · Pending with Deputy Director';
      break;
    case TRANSFER_STATUS_ID.APPROVED_BY_DEPUTY_DIRECTOR:
      pendingRole = null;
      previousRole = 'Deputy Director';
      nextRole = null;
      statusLabel = 'Approved by Deputy Director';
      badgeClass = 'bg-success-subtle text-success';
      isFinalState = true;
      break;
    case TRANSFER_STATUS_ID.OBJECTION_SENT_BACK: {
      // Backend stores Status = 7 for sendback across all roles without a dedicated PendingRole column.
      // If the backend SP supplies roleName indicating who sent it back, route back one level.
      const actorRole = context?.roleName ? normalizeTransferApprovalRole(context.roleName) : null;
      if (actorRole) {
        pendingRole = getPreviousTransferRole(actorRole);
        if (pendingRole === 'User') {
          previousRole = null;
          nextRole = 'Clerk';
          statusLabel = `Objection by ${actorRole} · Returned to User`;
        } else {
          previousRole = getPreviousTransferRole(pendingRole);
          nextRole = getNextTransferRole(pendingRole);
          statusLabel = `Objection by ${actorRole} · Returned to ${pendingRole}`;
        }
      } else {
        // Fallback when backend response does not identify the objecting role
        const isClerk = loggedInRoles.includes('Clerk');
      pendingRole = isClerk ? 'Clerk' : 'User';
      previousRole = isClerk ? 'User' : null;
      nextRole = isClerk ? 'Senior Assistant' : 'Clerk';
      statusLabel = 'Objection';
      }
      badgeClass = 'bg-danger-subtle text-danger';
      isObjection = true;
      break;
    }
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
      // Unknown status: do not grant action buttons by default
      pendingRole = null;
      previousRole = null;
      nextRole = null;
      statusLabel = statusName?.trim() || `Status ${statusId}`;
      break;
  }

  const masterLabel = statusMasterNames?.[statusId];
  if (masterLabel && masterLabel.trim()) {
    statusLabel = masterLabel.trim();
  }

  // Action button visibility is based strictly on the current pending stage & logged-in role,
  const canCurrentUserAct =
    !isFinalState &&
    pendingRole !== null &&
    pendingRole !== 'User' &&
    loggedInRoles.includes(pendingRole);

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

  GetTransferPropertyDocuments(applicantId: string, transferId: number | string, documentCategoryId?: number): Observable<any> {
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
