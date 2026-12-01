import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatPaginatorModule } from '@angular/material/paginator';
import { PageEvent } from '@angular/material/paginator';

interface RegistrationRecord {
  id: number;
  propertyId: number;
  allotteeCode: string;
  allotteeName: string;
  approvalStatus: string;
  remarks: string;
  rawData?: any;
}

@Component({
  selector: 'app-transfer-application-status',
  standalone: true,
  imports: [CommonModule, MatPaginatorModule],
  templateUrl: './transfer-application-status.html',
  styleUrl: './transfer-application-status.scss',
})
export class TransferApplicationStatus implements OnInit {

  searchText: string = '';
  selectedFilter: string = 'Pending';
  pageIndex = 0;
  pageSize = 10;
  pagedPropertyList: RegistrationRecord[] = [];
  registrationList: RegistrationRecord[] = [];
  filteredList: RegistrationRecord[] = [];
  isLoading = false;
  errorMessage: string | null = null;

  constructor(
    private router: Router,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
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
    this.router.navigate(['/transfer-property'], {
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
    this.router.navigate(['/transfer-property'], {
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
