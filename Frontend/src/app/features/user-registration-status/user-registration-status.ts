import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatPaginatorModule } from '@angular/material/paginator';
import { PageEvent } from '@angular/material/paginator';
import { finalize } from 'rxjs';
import { Userservice } from '../../core/service/UserService/userservice';

interface RegistrationRecord {
  id: number;
  propertyId: number;
  allotteeCode: string;
  allotteeName: string;
  approvalStatus: 'Approved' | 'Rejected' | 'Pending' | 'Objection' | 'Verified' | string;
  remarks: string;
  applicationType: 'Ownership' | 'Transfer';
  rawData?: any;
}

@Component({
  selector: 'app-user-registration-status',
  standalone: true,
  imports: [CommonModule, MatPaginatorModule],
  templateUrl: './user-registration-status.html',
  styleUrl: './user-registration-status.scss',
})
export class UserRegistrationStatus implements OnInit {

  searchText: string = '';
  selectedFilter: string = 'Pending';
  pageIndex = 0;
  pageSize = 10;
  pagedPropertyList: RegistrationRecord[] = [];
  registrationList: RegistrationRecord[] = [];
  private ownershipRecords: RegistrationRecord[] = [];
  private transferRecords: RegistrationRecord[] = [];
  filteredList: RegistrationRecord[] = [];
  isLoading = false;
  errorMessage: string | null = null;
  private pendingRequests = 0;
  private requestErrors: string[] = [];

  constructor(
    private router: Router,
    private _userService: Userservice,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.requestErrors = [];
    this.getRegistrationList();
    // this.getTransferDataList();
  }

  getRegistrationList(): void {
    this.startRequest();

    this._userService.GetAllUserRegisterPropertyById()
      .pipe(finalize(() => this.finishRequest()))
      .subscribe({
      next: (res: any) => {
        if (res?.success && Array.isArray(res.data)) {
            this.ownershipRecords = this.mapRecords(res.data, 'Ownership');
        } else {
            this.ownershipRecords = [];
          this.requestErrors.push('Ownership records returned an unexpected response.');
        }
        this.refreshList();
      },
      error: (err: any) => {
        console.error('Error fetching registration list:', err);
          this.ownershipRecords = [];
          this.requestErrors.push('Failed to load ownership records.');
          this.refreshList();
        },
      });
  }

//   getTransferDataList(): void {
//     this.startRequest();
// //here we have to change the service with actual srvice to get the data 
//     this._userService.GetAllUserRegisterPropertyById()
//       .pipe(finalize(() => this.finishRequest()))
//       .subscribe({
//         next: (res: any) => {
//           if (res?.success && Array.isArray(res.data)) {
//             this.transferRecords = this.mapRecords(res.data, 'Transfer');
//           } else {
//             this.transferRecords = [];
//             this.requestErrors.push('Transfer records returned an unexpected response.');
//           }
//           this.refreshList();
//         },
//         error: (err: any) => {
//           console.error('Error fetching transfer list:', err);
//           this.transferRecords = [];
//           this.requestErrors.push('Failed to load transfer records.');
//           this.refreshList();
//         },
//       });
//   }

  private mapRecords(items: any[], applicationType: RegistrationRecord['applicationType']): RegistrationRecord[] {
    return items.map((item: any) => ({
      id: item.id ?? 0,
      propertyId: item.propertyId ?? item.propertyID ?? item.id ?? 0,
      allotteeCode: item.allotteeCode || item.propertyCode || '—',
      allotteeName: item.currentOwnerName || item.allotteeName || '—',
      approvalStatus: item.applicationStatusName || item.statusName || this.getApprovalStatus(item.status),
      remarks: item.remarks ?? '',
      applicationType,
      rawData: item,
    }));
  }

  private getApprovalStatus(status: any): string {
    if (typeof status === 'string' && status.trim()) return status;
    if (status === 1) return 'Pending';
    if (status === 2 || status === 3 || status === 4) return 'Verified';
    if (status === 7) return 'Objection';
    return 'Pending';
  }

  private startRequest(): void {
    this.pendingRequests++;
    this.isLoading = true;
  }

  private finishRequest(): void {
    this.pendingRequests--;
    this.isLoading = this.pendingRequests > 0;
    this.errorMessage = this.requestErrors.length > 0
      ? this.requestErrors.join(' ')
      : null;
  this.cdr.detectChanges();
  }

  private refreshList(): void {
    this.registrationList = [...this.ownershipRecords, ...this.transferRecords];
    this.applyFilters();
    this.updatePagedList();
  }

  onSearch(): void {
    this.pageIndex = 0;
    this.applyFilters();
    this.updatePagedList();
    this.cdr.detectChanges();
  }

  onFilterChange(): void {
    this.pageIndex = 0;
    this.applyFilters();
    this.updatePagedList();
    this.cdr.detectChanges();
  }

  setStatusFilter(status: string): void {
    this.selectedFilter = status;
    this.pageIndex = 0;
    this.applyFilters();
    this.updatePagedList();
    this.cdr.detectChanges();
  }

  private applyFilters(): void {
    const term = (this.searchText || '').trim().toLowerCase();
    const filterStatus = (this.selectedFilter || '').trim().toLowerCase();

    this.filteredList = this.registrationList.filter(item => {
      const matchesSearch =
        term === '' ||
        (item.allotteeCode || '').toLowerCase().includes(term) ||
        (item.allotteeName || '').toLowerCase().includes(term);

      const itemStatus = (item.approvalStatus || '').trim().toLowerCase();

      let matchesStatus: boolean;
      if (filterStatus === '') {
        matchesStatus = true;
      } else if (filterStatus === 'approved/verified') {
        matchesStatus = itemStatus.includes('approved') || itemStatus.includes('verified');
      } else {
        matchesStatus = itemStatus.includes(filterStatus);
      }

      return matchesSearch && matchesStatus;
    });
  }

  getTotalCount(): number {
    return this.registrationList.length;
  }

  getPendingCount(): number {
    return this.registrationList.filter(item =>
      (item.approvalStatus || '').trim().toLowerCase().includes('pending')
    ).length;
  }

  getObjectionCount(): number {
    return this.registrationList.filter(item =>
      (item.approvalStatus || '').trim().toLowerCase().includes('objection')
    ).length;
  }

  getApprovedOrVerifiedCount(): number {
    return this.registrationList.filter(item => {
      const s = (item.approvalStatus || '').trim().toLowerCase();
      return s.includes('approved') || s.includes('verified');
    }).length;
  }

  getStatusClass(status: string | null | undefined): string {
    const s = (status || '').toLowerCase().trim();
    if (s.includes('objection'))                        return 'status-objection';
    if (s.includes('reject'))                           return 'status-rejected';
    if (s.includes('verified') || s.includes('clerk')) return 'status-verified';
    if (s.includes('approved'))                         return 'status-approved';
    if (s.includes('pending'))                          return 'status-pending';
    return 'status-default';
  }

  onView(item: RegistrationRecord): void {
    const route = item.applicationType === 'Transfer' ? '/transfer-property' : '/user-verification';
    this.router.navigate([route], {
      queryParams: {
        mode:           'view',
        propertyCode:   item.allotteeCode,
        id:             item.id || item.propertyId,
        approvalStatus: item.approvalStatus || '',
        remarks:        item.remarks || ''
      },
      state: {
        registrationData: item.rawData || item
      }
    });
  }

  onEdit(item: RegistrationRecord): void {
    const route = item.applicationType === 'Transfer' ? '/transfer-property' : '/register-property';
    this.router.navigate([route], {
      queryParams: {
        mode:         'edit',
        propertyCode: item.allotteeCode,
        id:           item.id || item.propertyId
      },
      state: {
        registrationData: item.rawData || item
      }
    });
  }

  onPageChange(event: PageEvent): void {
    this.pageSize  = event.pageSize;
    this.pageIndex = event.pageIndex;
    this.updatePagedList();
    this.cdr.detectChanges();
  }

  updatePagedList(): void {
    const startIndex = this.pageIndex * this.pageSize;
    this.pagedPropertyList = this.filteredList.slice(startIndex, startIndex + this.pageSize);
  }
}