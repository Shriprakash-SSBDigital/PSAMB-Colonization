import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ToastrService } from 'ngx-toastr';
import {
  getLoggedInApprovalRoles,
  getTransferStageIndex,
  resolveTransferWorkflowState,
  TransferService,
} from '../../core/service/TransferService/transfer-service';

interface TransferPropertyModel {
  id: number;
  propertyId: number | null;
  createdBy: string | number | null;
  propertyCode : string;
  ownerName: string;
  district: string;
  branch: string;
  mandiName: string;
  plotType: string;
  plotNumber: string;
  status: string;
  registrationDate: string;
  transferRegistrationData?: Record<string, unknown>;
}

@Component({
  selector: 'app-transfer-property-verification',
  standalone: true,
   imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatPaginatorModule,
    MatTooltipModule,
  ],
  templateUrl: './transfer-property-verification.html',
  styleUrl: './transfer-property-verification.scss',
})
export class TransferPropertyVerification implements OnInit {

  constructor(
    private router: Router,
    private transferService: TransferService,
    private toastr: ToastrService,
    private cdr: ChangeDetectorRef
  ) { }

  isLoading = false;
  errorMessage: string | null = null;
  searchText = '';
  selectedStatus = 'All';
  selectedMarketCommittee = 'All';
  districtList: string[] = [];
  mandiList: string[] = [];
  marketCommitteeList: string[] = [];
  propertyList: TransferPropertyModel[] = [];
  filteredPropertyList: TransferPropertyModel[] = [];
  pagedPropertyList: TransferPropertyModel[] = [];
  pageIndex = 0;
  pageSize = 10;
  selectedBranch = 'All';
  selectedDistrict = 'All';
  selectedMandi = 'All';

  // Slot Modal State
  isSlotModalOpen = false;
  selectedSlotProperty: TransferPropertyModel | null = null;
  slotDate = '';
  slotTime = '';
  slotSubmitted = false;
  isSlotSubmitting = false;
  readonly minSlotDate = new Date().toISOString().split('T')[0];

  ngOnInit(): void {
    this.loadTransferProperties();
  }

  private loadTransferProperties(): void {
    this.isLoading = true;
    this.errorMessage = null;
    this.transferService.GetTransferPropertyVerification(
      this.getUserId(),
      '',
      '0',
      0,
      0
    ).subscribe({
      next: (res: any) => {
        if (res?.success === false) {
          this.propertyList = [];
          this.errorMessage = res.message || 'Unable to load transfer verification data.';
          console.error('Transfer property verification request failed:', res.message);
          this.buildFilterOptions();
          this.applyFilter();
          this.isLoading = false;
          this.cdr.detectChanges();
          return;
        }

        const data = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];

        this.propertyList = data.map((item: any) => {
          const statusId = item.status ?? item.Status;
          const propertyNumber = item.propertyCode ?? item.PropertyCode
            ?? item.allotteeCode ?? item.AllotteeCode
            ?? item.plotNo ?? item.PlotNo;

          return {
            id: Number(item.id ?? item.Id ?? 0),
            propertyId: item.propertyId == null && item.PropertyId == null
              ? null
              : Number(item.propertyId ?? item.PropertyId),
            createdBy: item.createdBy ?? item.CreatedBy ?? null,
            propertyCode: propertyNumber == null ? 'N/A' : String(propertyNumber),
            ownerName: item.currentOwnerName ?? item.CurrentOwnerName ?? 'N/A',
            district: item.districtName ?? item.DistrictName ?? 'N/A',
            branch: item.branchName ?? item.BranchName ?? 'N/A',
            mandiName: item.mandiName ?? item.MandiName ?? 'N/A',
            plotType: item.plotType ?? item.PlotType ?? 'N/A',
            plotNumber: String(item.plotNo ?? item.PlotNo ?? ''),
            status: this.mapStatus(item.statusName ?? item.StatusName, statusId),
            registrationDate: item.createdDate ?? item.CreatedDate ?? '',
            transferRegistrationData: { ...item },
          };
        });

        this.buildFilterOptions();
        this.applyFilter();
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (error: unknown) => {
        console.error('Error fetching transfer property verification data:', error);
        this.propertyList = [];
        this.errorMessage = 'Unable to load transfer verification data.';
        this.applyFilter();
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  private getUserId(): string {
    try {
      const session = sessionStorage.getItem('cp_session');
      if (session) {
        const user = JSON.parse(session);
        const userId = user?.userId ?? user?.id ?? user?.applicantId;
        if (userId != null && String(userId).trim() !== '') {
          return String(userId).trim();
        }
      }
    } catch (error) {
      console.error('Error reading session data:', error);
    }

    try {
      const token = sessionStorage.getItem('token');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const userId = payload?.UserId ?? payload?.userId ?? payload?.id
          ?? payload?.ApplicantId ?? payload?.applicantId ?? payload?.sub;
        if (userId != null && String(userId).trim() !== '') {
          return String(userId).trim();
        }
      }
    } catch (error) {
      console.error('Error decoding token:', error);
    }

    return sessionStorage.getItem('registered_user_id')
      || sessionStorage.getItem('userId')
      || '';
  }

  private mapStatus(statusName: string | null | undefined, statusId: number | string | null | undefined): string {
    const workflow = resolveTransferWorkflowState(statusId, statusName);
    if (workflow.isObjection) return 'Objection';
    if (workflow.isFinalState) return 'Verified';

    if (workflow.canCurrentUserAct) {
      return 'Pending';
    }

    const userRoles = getLoggedInApprovalRoles();
    if (workflow.pendingRole && workflow.pendingRole !== 'User' && userRoles.length > 0) {
      const pendingStageIndex = getTransferStageIndex(workflow.pendingRole);
      const hasPassedCurrentUserStage = userRoles.some((role) => {
        const roleIndex = getTransferStageIndex(role);
        return roleIndex >= 0 && pendingStageIndex > roleIndex;
      });
      if (hasPassedCurrentUserStage) {
        return 'Verified';
      }
    }
    return 'Pending';
  }

  private buildFilterOptions(): void {
    this.marketCommitteeList = Array.from(
      new Set(this.propertyList.map(property => property.branch).filter(value => value && value !== 'N/A'))
    ).sort();
    this.districtList = Array.from(
      new Set(this.propertyList.map(property => property.district).filter(value => value && value !== 'N/A'))
    ).sort();
    this.refreshMandiOptions();
  }

   refreshMandiOptions(): void {
    const source = this.selectedDistrict === 'All'
      ? this.propertyList
      : this.propertyList.filter(p => p.district === this.selectedDistrict);

    this.mandiList = Array.from(
      new Set(source.map(p => p.mandiName).filter(m => !!m && m !== 'N/A'))
    ).sort();

    // If the previously selected mandi no longer belongs to this district, reset it
    if (this.selectedMandi !== 'All' && !this.mandiList.includes(this.selectedMandi)) {
      this.selectedMandi = 'All';
    }
  }

    onPageChange(event: PageEvent): void {
    this.pageSize = event.pageSize;
    this.pageIndex = event.pageIndex;
    this.updatePagedList();
  }

  onDistrictChange(): void {
    this.refreshMandiOptions();
    this.applyFilter();
  }
  onMarketCommitteeChange(): void {
    this.applyFilter();
  }

  clearDistrict(event: Event): void {
    event.stopPropagation();
    this.selectedDistrict = 'All';
    this.onDistrictChange();
  }

  clearMandi(event: Event): void {
    event.stopPropagation();
    this.selectedMandi = 'All';
    this.applyFilter();
  }

  clearMarketCommittee(event: Event): void {
    event.stopPropagation();
    this.selectedMarketCommittee = 'All';
    this.onMarketCommitteeChange();
  }

applyFilter(): void {
    this.pageIndex = 0;
    this.filteredPropertyList = this.propertyList.filter(property => {
      const matchesSearch =
        property.propertyCode.toLowerCase().includes(this.searchText.toLowerCase());

      const matchesStatus =
        this.selectedStatus === 'All' ||
        property.status === this.selectedStatus ||
        (this.selectedStatus === 'Objection' && property.status === 'Objected by Senior Assistant');

      const matchesBranch =
        this.selectedBranch === 'All' ||
        property.branch === this.selectedBranch;

      const matchesDistrict =
        this.selectedDistrict === 'All' ||
        property.district === this.selectedDistrict;

      const matchesMandi =
        this.selectedMandi === 'All' ||
        property.mandiName === this.selectedMandi;

      const matchesMarketCommittee =
        this.selectedMarketCommittee === 'All' ||
        property.branch === this.selectedMarketCommittee;

      return matchesSearch && matchesStatus && matchesBranch && matchesDistrict && matchesMandi && matchesMarketCommittee;
    });

    this.updatePagedList();
  }

  updatePagedList(): void {
    const startIndex = this.pageIndex * this.pageSize;
    this.pagedPropertyList = this.filteredPropertyList.slice(startIndex, startIndex + this.pageSize);
  }

  viewDetails(property: TransferPropertyModel): void {
    this.router.navigate(['/transfer-property'], {
      queryParams: { id: property.id, createdBy: property.createdBy, mode: 'verify' },
      state: { registrationData: property.transferRegistrationData },
    });
  }

  setSlot(property?: TransferPropertyModel): void {
    this.selectedSlotProperty = property ?? null;
    this.slotDate = '';
    this.slotTime = '';
    this.slotSubmitted = false;
    this.isSlotModalOpen = true;
  }

  closeSlotModal(): void {
    this.isSlotModalOpen = false;
    this.selectedSlotProperty = null;
    this.slotSubmitted = false;
    this.isSlotSubmitting = false;
  }

  createSlot(): void {
    this.slotSubmitted = true;
    if (!this.slotDate || !this.slotTime || this.isSlotSubmitting) {
      return;
    }

    const property = this.selectedSlotProperty;
    if (
      !property ||
      property.propertyId === null ||
      !Number.isFinite(property.propertyId) ||
      property.propertyId <= 0 ||
      !Number.isFinite(property.id) ||
      property.id <= 0
    ) {
      this.toastr.error('Unable to create a slot because the transfer property details are missing.', 'Slot Not Created');
      return;
    }

    this.isSlotSubmitting = true;
    this.transferService.TransferSlotBooking({
      propertyId: property.propertyId,
      propertyCode: property.propertyCode,
      transferID: property.id,
      slotDate: this.slotDate,
      slotTime: this.slotTime,
      createdBy: this.getUserId(),
      createdDate: new Date().toISOString(),
    }).subscribe({
      next: (response: any) => {
        if (response?.success === false || response?.Success === false) {
          this.toastr.error(
            response.message ?? response.Message ?? 'Unable to create the transfer slot.',
            'Slot Not Created'
          );
          this.isSlotSubmitting = false;
      return;
    }

    this.toastr.success(`Slot created for ${this.slotDate} at ${this.slotTime}.`, 'Slot Created');
    this.closeSlotModal();
      },
      error: (error: any) => {
        console.error('Error creating transfer slot:', error);
        this.toastr.error(
          error?.error?.message ?? error?.error?.Message ?? 'Unable to create the transfer slot.',
          'Slot Not Created'
        );
        this.isSlotSubmitting = false;
      },
    });
  }

  OpenTotalRegistration(): void {
    this.selectedStatus = 'All';
    this.applyFilter();
  }

  OpenPendingRegistration(): void {
    this.selectedStatus = 'Pending';
    this.applyFilter();
  }

  OpenVerifiedRegistration(): void {
    this.selectedStatus = 'Verified';
    this.applyFilter();
  }

  OpenRejectedRegistration(): void {
    this.selectedStatus = 'Objection';
    this.applyFilter();
  }

  get pendingCount(): number {
    return this.propertyList.filter(property => property.status === 'Pending').length;
  }

  get verifiedCount(): number {
    return this.propertyList.filter(property => property.status === 'Verified').length;
  }

  get objectionCount(): number {
    return this.propertyList.filter(property =>
      property.status === 'Objection' || property.status === 'Objected by Senior Assistant'
    ).length;
  }
}
