import { Component, OnInit, HostListener, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { finalize, forkJoin } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { Propertybidderregn } from '../../core/service/Property-Bidder-RegnService/propertybidderregn';
import { Userservice } from '../../core/service/UserService/userservice';
import { Common } from '../../core/service/CommonService/common';
import {
  getLoggedInApprovalRoles,
  resolveTransferWorkflowState,
  TRANSFER_STATUS_ID,
  TransferApprovalRole,
  TransferService,
  TransferWorkflowContext,
  TransferWorkflowState,
} from '../../core/service/TransferService/transfer-service';
import { FileService, FileUploadPayload } from '../../core/service/FileService/file-service';
import { environment } from '../../../environments/environment';

interface TransferType {
  id: number;
  transferTypeName: string;
}

interface TransferSlotProperty {
  id: number;
  propertyId: number | null;
  propertyCode: string;
  ownerName: string;
  plotNumber: string;
}

export interface DocumentConfig {
  key: string;
  label: string;
  visible: string[];
  requiredForTransferType: boolean;
}

@Component({
  selector: 'app-transfer-property',
  imports: [CommonModule, FormsModule, ReactiveFormsModule, ConfirmDialogModule],
  standalone: true,
  templateUrl: './transfer-property.html',
  styleUrl: './transfer-property.scss',
  providers: [ConfirmationService],
})
export class TransferProperty implements OnInit {

  @ViewChild('aadhaarNumberInput') private aadhaarNumberInput?: ElementRef<HTMLInputElement>;

  readonly allowedFileTypes = '.jpeg,.jpg,.png,.pdf';

  transferTypes: TransferType[] = [];

  readonly commonDocuments: DocumentConfig[] = [
    {
      key: 'conveyanceDeed',
      label: 'Conveyance Deed (Form B)',
      visible: ['1', '2', '3'],
      requiredForTransferType: false
    },
    {
      key: 'bankNoc',
      label: 'NOC from Concerned Bank',
      visible: ['1', '2', '3'],
      requiredForTransferType: false
    },
    {
      key: 'saleDeed',
      label: 'Registered Sale Deed (Certified Copy)',
      visible: ['1', '3'],
      requiredForTransferType: true
    },
    {
      key: 'powerOfAttorney',
      label: 'Power of Attorney, if applicable',
      visible: ['1'],
      requiredForTransferType: true
    },
    {
      key: 'partnershipDeed',
      label: 'Partnership Deed',
      visible: ['1', '3'],
      requiredForTransferType: true
    },
    {
      key: 'deathCertificate',
      label: 'Death Certificate of Deceased',
      visible: ['2:withoutWill', '2:withWill'],
      requiredForTransferType: true
    },
    {
      key: 'legalHeirCertificate',
      label: 'Legal Heirs Report',
      visible: ['2:withoutWill', '2:withWill'],
      requiredForTransferType: true
    },
    {
      key: 'registeredWill',
      label: 'Registered Will of Deceased',
      visible: ['2:withWill'],
      requiredForTransferType: true
    },
    {
      key: 'requiredNotarizedDoc',
      label: 'Required Notarized Document',
      visible: ['3'],
      requiredForTransferType: true
    },
  ];

  get documents(): DocumentConfig[] {
    if (!this.selectedTransferType) {
      return [];
    }

    const category = this.selectedTransferType === '2' && this.selectedWillOption
      ? `${this.selectedTransferType}:${this.selectedWillOption}`
      : '';
    return this.commonDocuments.filter((document) =>
      document.visible.includes(this.selectedTransferType) || document.visible.includes(category)
    );
  }

  selectedTransferType = '';
  selectedWillOption = '';

  protected propertyForm: FormGroup;
  isSubmitting = false;
  districts: any[] = [];
  bidderDistricts: any[] = [];
  states: any[] = [];
  cities: any[] = [];
  marketCommittees: any[] = [];
  mandis: any[] = [];
  plotTypes: any[] = [];
  plotNumbers: any[] = [];
  plotSizes: any[] = [];

  isDistrictDropdownOpen = false;
  isMarketCommitteeDropdownOpen = false;
  isMandiDropdownOpen = false;
  isPlotTypeDropdownOpen = false;
  isPlotNumberDropdownOpen = false;
  isPlotSizeDropdownOpen = false;
  isStateDropdownOpen = false;
  isOwnerDistrictDropdownOpen = false;
  isCityDropdownOpen = false;

  districtSearchText = '';
  marketCommitteeSearchText = '';
  mandiSearchText = '';
  plotTypeSearchText = '';
  plotNumberSearchText = '';
  plotSizeSearchText = '';
  stateSearchText = '';
  ownerDistrictSearchText = '';
  citySearchText = '';
  propertyData: any;
  isOwnerInfoReadOnly = false;

  aadhaarDocPath: string | null = null;
  panDocPath: string | null = null;
  passportDocPath: string | null = null;
  addrDocPath: string | null = null;
  propertyTypes: any[] = [];

  sessionId = '';
  private formReferenceDataLoaded = false;

  // Backend FileService.GetDocumentTypeFolder IDs for PropertyDocument (category 4):
  // 3 No Due Certificate, 
  // 5 Conveyance Deed, 
  // 6 Sale Deed,
  // 7 Transfer Order,
  // 8 Legal Heir Certificate,
  // 9 NOC from Concerned Bank,
  // 10 Power of Attorney,
  // 11 Partnership Deed,
  // 12 Death Certificate,
  // 13 Registered Will, 
  // 14 Required Notarized 
  // PermissionToSellCertificate is in the DTO but has no PropertyDocument type ID.
  readonly documentTypeMap: Record<string, number> = {
    noDueCertificate: 3,
    bForm: 4,
    conveyanceDeed: 5,
    saleDeed: 6,
    // transferOrder: 7,
    legalHeirCertificate: 8,
    bankNoc: 9,
    powerOfAttorney: 10,
    partnershipDeed: 11,
    deathCertificate: 12,
    registeredWill: 13,
    requiredNotarizedDoc: 14,
  };

  private readonly documentPayloadFieldMap: Record<string, string> = {
    conveyanceDeed: 'conveyanceDeed',
    saleDeed: 'saleDeed',
    powerOfAttorney: 'powerOfAttorney',
    partnershipDeed: 'partnershipDeed',
    deathCertificate: 'deathCertificate',
    legalHeirCertificate: 'legalHeirCertificate',
    bankNoc: 'nocFromConcernedBank',
    requiredNotarizedDoc: 'requiredNotarizedDocument',
  };

  readonly identificationDocumentMap: Record<string, number> = {
    aadhaarProof: 1,
    panProof: 5,
  };

  uploadingStates: Record<string, boolean> = {};
  uploadedDocData: Record<string, { userDocumentId: number; storedFileName: string; relativePath: string; fileUrl: string }> = {};

  // View / Verification mode state
  isViewMode = false;
  isVerificationMode = false;
  verificationId: number | null = null;
  verificationStatusId: number = TRANSFER_STATUS_ID.PENDING_WITH_CLERK;
  verificationStatus: 'pending' | 'verified' | 'objection' = 'pending';
  loggedInApprovalRoles: TransferApprovalRole[] = [];
  statusMasterNames: Record<number, string> = {};
  workflowState: TransferWorkflowState = resolveTransferWorkflowState(TRANSFER_STATUS_ID.PENDING_WITH_CLERK);
  remarksReadOnly = '';
  isRefreshingVerification = false;
  verificationRefreshFailed = false;
  decisionForm!: FormGroup;
  activeDecision: 'approve' | 'reject' | null = null;
  showValidationHint = false;
  submittingDecision = false;
  isSlotModalOpen = false;
  selectedSlotProperty: TransferSlotProperty | null = null;
  slotDate = '';
  slotTime = '';
  slotSubmitted = false;
  isSlotSubmitting = false;
  readonly minSlotDate = new Date().toISOString().split('T')[0];

  get canBookTransferSlots(): boolean {
    return this.loggedInApprovalRoles.includes('Clerk');
  }

  constructor(
    private fb: FormBuilder,
    private service: Propertybidderregn,
    private userService: Userservice,
    private commonService: Common,
    private transferService: TransferService,
    private fileService: FileService,
    private toastr: ToastrService,
    private route: ActivatedRoute,
    private router: Router,
    private confirmationService: ConfirmationService,
    private cdr: ChangeDetectorRef
  ) {
    const documentControls = this.commonDocuments.reduce<Record<string, unknown>>((controls, document) => {
      controls[`${document.key}Selected`] = [false];
      controls[`${document.key}File`] = [null, this.fileTypeValidator()];
      return controls;
    }, {});

    this.propertyForm = this.fb.group(
      {
        transferType: ['', Validators.required],
        deathWillOption: [''],
        allotteeCode: [''],
        districtId: ['', Validators.required],
        branchId: ['', Validators.required],
        mandiId: ['', Validators.required],
        plotNumber: ['', Validators.required],
        plotTypeId: ['', Validators.required],
        plotSize: ['', Validators.required],
        currentOwnerName: ['', Validators.required],
        guardianName: ['', Validators.required],
        mobileNumber: ['', [Validators.required, Validators.pattern(/^[1-9]\d{9}$/)]],
        email: ['', [Validators.required, Validators.email]],
        state: ['', Validators.required],
        ownerDistrict: ['', Validators.required],
        city: ['', Validators.required],
        address: ['', Validators.required],
        aadhaarNumber: ['', Validators.pattern(/^\d{12}$/)],
        aadhaarProof: [null, this.fileTypeValidator()],
        panNo: ['', Validators.pattern(/^[A-Z]{5}\d{4}[A-Z]$/i)],
        panProof: [null, this.fileTypeValidator()],
        ...documentControls,
      },
      { validators: this.conditionalDocumentValidator() },
    );
  }

  closeAllDropdowns() {
    this.isDistrictDropdownOpen = false;
    this.isMarketCommitteeDropdownOpen = false;
    this.isMandiDropdownOpen = false;
    this.isPlotTypeDropdownOpen = false;
    this.isPlotNumberDropdownOpen = false;
    this.isPlotSizeDropdownOpen = false;
    this.isStateDropdownOpen = false;
    this.isOwnerDistrictDropdownOpen = false;
    this.isCityDropdownOpen = false;
    this.districtSearchText = '';
    this.marketCommitteeSearchText = '';
    this.mandiSearchText = '';
    this.plotTypeSearchText = '';
    this.plotNumberSearchText = '';
    this.plotSizeSearchText = '';
    this.stateSearchText = '';
    this.ownerDistrictSearchText = '';
    this.citySearchText = '';
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event) {
    this.closeAllDropdowns();
  }

  ngOnInit(): void {
    this.propertyForm.get('districtId')?.valueChanges.subscribe((districtId) => {
      this.marketCommittees = [];
      this.propertyForm.get('branchId')?.setValue('', { emitEvent: false });
      this.mandis = [];
      this.propertyForm.get('mandiId')?.setValue('', { emitEvent: false });
      this.plotTypes = [];
      this.propertyForm.get('plotTypeId')?.setValue('', { emitEvent: false });
      this.plotNumbers = [];
      this.propertyForm.get('plotNumber')?.setValue('', { emitEvent: false });
      this.plotSizes = [];
      this.propertyForm.get('plotSize')?.setValue('', { emitEvent: false });
      if (districtId) {
        this.loadMarketCommittees(districtId);
      }
    });

    this.propertyForm.get('branchId')?.valueChanges.subscribe((branchId) => {
      this.mandis = [];
      this.propertyForm.get('mandiId')?.setValue('', { emitEvent: false });
      this.plotTypes = [];
      this.propertyForm.get('plotTypeId')?.setValue('', { emitEvent: false });
      this.plotNumbers = [];
      this.propertyForm.get('plotNumber')?.setValue('', { emitEvent: false });
      this.plotSizes = [];
      this.propertyForm.get('plotSize')?.setValue('', { emitEvent: false });
      if (branchId) {
        this.loadMandis(branchId);
      }
    });

    this.propertyForm.get('mandiId')?.valueChanges.subscribe((mandiId) => {
      this.plotTypes = [];
      this.propertyForm.get('plotTypeId')?.setValue('', { emitEvent: false });
      this.plotNumbers = [];
      this.propertyForm.get('plotNumber')?.setValue('', { emitEvent: false });
      this.plotSizes = [];
      this.propertyForm.get('plotSize')?.setValue('', { emitEvent: false });
      if (mandiId) {
        this.loadPlotTypes(mandiId);
      }
    });

    this.propertyForm.get('plotTypeId')?.valueChanges.subscribe((plotTypeId) => {
      this.plotNumbers = [];
      this.propertyForm.get('plotNumber')?.setValue('', { emitEvent: false });
      this.plotSizes = [];
      this.propertyForm.get('plotSize')?.setValue('', { emitEvent: false });
      const mandiId = this.propertyForm.get('mandiId')?.value;
      if (mandiId && plotTypeId) {
        this.loadPlotNumbers(mandiId, plotTypeId);
      }
    });

    this.propertyForm.get('plotNumber')?.valueChanges.subscribe((plotNumber) => {
      this.plotSizes = [];
      this.propertyForm.get('plotSize')?.setValue('', { emitEvent: false });
      if (plotNumber) {
        this.loadPlotSizes(plotNumber);
      }
    });

    this.propertyForm.get('state')?.valueChanges.subscribe((stateId) => {
      this.propertyForm.get('ownerDistrict')?.setValue('', { emitEvent: false });
      this.propertyForm.get('city')?.setValue('', { emitEvent: false });
      this.cities = [];
      this.bidderDistricts = [];
      if (stateId) {
        this.loadOwnerDistricts(stateId);
      }
    });

    this.propertyForm.get('ownerDistrict')?.valueChanges.subscribe((districtId) => {
      this.cities = [];
      this.propertyForm.get('city')?.setValue('', { emitEvent: false });
      if (districtId) {
        this.loadCities(districtId);
      }
    });

    this.loggedInApprovalRoles = getLoggedInApprovalRoles();

    this.decisionForm = this.fb.group({
      decision: [null, Validators.required],
      remarks: [''],
    });

    this.route.queryParams.subscribe((params) => {
      const mode = params['mode'];
      this.isVerificationMode = mode === 'verify';
      this.isViewMode = mode === 'view' || this.isVerificationMode;

      if (this.isVerificationMode) {
        this.loadTransferTypes();
        this.loadApplicationStatuses();
      } else {
        this.loadFormReferenceData();
      }

      if (this.isViewMode || mode === 'edit') {
        if (!this.isVerificationMode) {
          this.loadProfileAndPatchOwnerInfo(false);
        }
        this.isOwnerInfoReadOnly = this.isViewMode;
        if (this.isViewMode) {
          this.propertyForm.disable({ emitEvent: false });
        }

        const stateData = history.state?.registrationData;
        if (stateData) {
          this.patchTransferData(stateData);
        } else if (params['id']) {
          const targetId = Number(params['id']);
          const createdBy = String(params['createdBy'] || '');
          this.loadTransferRecordById(targetId, createdBy);
        }
      } else {
        this.loadProfileAndPatchOwnerInfo(true);
      }
    });
  }

  private loadFormReferenceData(): void {
    if (this.formReferenceDataLoaded) {
      return;
    }

    this.formReferenceDataLoaded = true;
    this.loadTransferTypes();
    this.loadStates();
    this.loadDistricts();
  }

  get remarksControl(): AbstractControl {
    return this.decisionForm.get('remarks')!;
  }

  get showRemarksReadOnly(): boolean {
    return this.isVerificationMode && (this.workflowState.isObjection || !!this.remarksReadOnly);
  }

  get showActionButtons(): boolean {
    return this.isVerificationMode &&
      this.workflowState.canCurrentUserAct &&
      !this.isRefreshingVerification &&
      !this.verificationRefreshFailed &&
      !this.isSlotModalOpen;
  }

  get verificationStatusLabel(): string {
    return this.workflowState.statusLabel;
  }

  get verificationStatusClass(): string {
    return this.workflowState.badgeClass;
  }

  private loadApplicationStatuses(): void {
    this.commonService.getApplicationStatuses().subscribe({
      next: (res: any) => {
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const map: Record<number, string> = {};
        list.forEach((item: any) => {
          const id = Number(item?.applicationStatusId ?? item?.ApplicationStatusId);
          const name = String(item?.applicationStatusName ?? item?.ApplicationStatusName ?? '').trim();
          if (Number.isFinite(id) && name) {
            map[id] = name;
          }
        });
        this.statusMasterNames = map;
        this.setVerificationStatus(
          this.verificationStatusId,
          this.propertyData?.statusName ?? this.propertyData?.StatusName
        );
        this.cdr.detectChanges();
      },
      error: () => {
        // Fallback labels in resolveTransferWorkflowState remain active
      },
    });
  }

  private loadTransferRecordById(targetId: number, createdBy: string): void {
    this.isRefreshingVerification = true;
    this.verificationRefreshFailed = false;
    this.transferService.GetTransferPropertyVerification(createdBy, '', '0', 0, 0).subscribe({
      next: (res: any) => {
        if (res?.success === false || res?.Success === false) {
          this.finishVerificationRefresh(false);
          return;
        }
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const match = list.find((item: any) => Number(item?.id ?? item?.Id) === targetId);
        if (match) {
          this.patchTransferData(match);
        }
        this.finishVerificationRefresh(!!match);
      },
      error: (error: unknown) => {
        console.error('Error refreshing transfer verification data:', error);
        this.finishVerificationRefresh(false);
      },
    });
  }

  private finishVerificationRefresh(loaded: boolean): void {
    this.isRefreshingVerification = false;
    this.verificationRefreshFailed = !loaded;
    this.cdr.detectChanges();
  }

  patchTransferData(d: any): void {
    if (!d) return;
    this.propertyData = d;
    this.verificationId = Number(d.id ?? d.Id ?? 0) || null;

    const rawStatusId = d.statusId ?? d.StatusId ?? d.status ?? d.Status ?? d.applicationStatusId ?? d.ApplicationStatusId;
    const statusName = String(d.statusName ?? d.StatusName ?? '');
    this.remarksReadOnly = d.remarks ?? d.Remarks ?? '';
    this.setVerificationStatus(rawStatusId, statusName, {
      roleName: d.roleName ?? d.RoleName ?? null,
      modifiedUserName: d.modifiedUserName ?? d.ModifiedUserName ?? null,
      label: d.label ?? d.Label ?? null,
    });

    const transferTypeId = d.transferTypeID ?? d.transferTypeId ?? '';
    this.selectedTransferType = transferTypeId !== '' && transferTypeId !== null && transferTypeId !== undefined
      ? String(transferTypeId)
      : '';

    if (this.selectedTransferType === '2') {
      if (d.willOption === true || d.willOption === 'true' || d.willOption === 1) {
        this.selectedWillOption = 'withWill';
      } else if (d.willOption === false || d.willOption === 'false' || d.willOption === 0) {
        this.selectedWillOption = 'withoutWill';
      } else {
        this.selectedWillOption = '';
      }
    } else {
      this.selectedWillOption = '';
    }

    const districtId = d.districtId ?? d.DistrictId ?? '';
    const branchId = d.branchId ?? d.BranchId ?? '';
    const mandiId = d.mandiId ?? d.MandiId ?? '';
    const plotTypeId = d.plotTypeId ?? d.PlotTypeId ?? '';
    const plotNo = d.plotNo ?? d.PlotNo ?? d.plotNumber ?? '';
    const plotSize = d.plotSize ?? d.PlotSize ?? '';
    const ownerStateId = d.ownerStateID ?? d.allotteeStateId ?? d.state ?? '';
    const ownerDistrictId = d.ownerDistrtictID ?? d.allotteeDistrictId ?? d.ownerDistrict ?? '';
    const ownerCityId = d.ownerCityID ?? d.allotteeCityId ?? d.city ?? '';

    const docFlagMap: Record<string, unknown> = {
      conveyanceDeed: d.conveyanceDeed,
      saleDeed: d.saleDeed,
      powerOfAttorney: d.powerOfAttorney,
      partnershipDeed: d.partnershipDeed,
      deathCertificate: d.deathCertificate,
      legalHeirCertificate: d.legalHeirCertificate,
      bankNoc: d.nocFromConcernedBank,
      requiredNotarizedDoc: d.requiredNotarizedDocument,
    };

    const patchValues: Record<string, any> = {
      transferType: this.selectedTransferType,
      deathWillOption: this.selectedWillOption,
      allotteeCode: d.allotteeCode || d.propertyCode || '',
      districtId,
      branchId,
      mandiId,
      plotTypeId,
      plotNumber: plotNo,
      plotSize,
      currentOwnerName: d.currentOwnerName || d.allotteeName || '',
      guardianName: d.fatherHusbandName || d.allotteeFatherName || '',
      mobileNumber: d.mobileNumber || d.allotteeMobileNo || '',
      email: d.email || d.allotteeEmail || '',
      state: ownerStateId,
      ownerDistrict: ownerDistrictId,
      city: ownerCityId,
      address: d.address || d.allotteeAddress || '',
      aadhaarNumber: this.normalizeAadhaarValue(d.aadhaarNumber || d.aadharNumber || ''),
      panNo: d.panNumber || d.panNo || '',
    };

    this.commonDocuments.forEach((doc) => {
      const val = docFlagMap[doc.key];
      if (val === true || val === 1 || val === '1' || val === 'true') {
        patchValues[`${doc.key}Selected`] = true;
      }
    });

    this.propertyForm.patchValue(patchValues, { emitEvent: false });
    this.maskPatchedAadhaar();

    if (this.isViewMode) {
      this.propertyForm.disable({ emitEvent: false });
    }

    if (!this.isVerificationMode) {
    const tasks: Record<string, any> = {};
    if (districtId) tasks['marketCommittees'] = this.service.getPropertyMandiBranchesByDistrict(districtId);
    if (branchId) tasks['mandis'] = this.service.getPropertyMandiBranchesByBranchId(branchId);
    if (mandiId) tasks['plotTypes'] = this.service.getPropertyPlotTypesAsync(mandiId);
    if (mandiId && plotTypeId) tasks['plotNumbers'] = this.service.getPlotsByPlotTypesAsync(mandiId, plotTypeId);
    if (mandiId && plotTypeId && plotNo) tasks['plotSizes'] = this.userService.GetMandiPlotSizeByPlotNo(mandiId, plotTypeId, plotNo);
    if (ownerStateId) tasks['ownerDistricts'] = this.commonService.getAllDistrict(ownerStateId);
    if (ownerDistrictId) tasks['cities'] = this.commonService.GetAllCityByDistrictID(ownerDistrictId);

    if (Object.keys(tasks).length > 0) {
      forkJoin(tasks).subscribe({
        next: (resps: any) => {
          if (resps.marketCommittees) this.marketCommittees = resps.marketCommittees?.data || resps.marketCommittees || [];
          if (resps.mandis) this.mandis = resps.mandis?.data || resps.mandis || [];
          if (resps.plotTypes) this.plotTypes = resps.plotTypes?.data || resps.plotTypes || [];
          if (resps.plotNumbers) this.plotNumbers = resps.plotNumbers?.data || resps.plotNumbers || [];
          if (resps.plotSizes) this.plotSizes = resps.plotSizes?.data || resps.plotSizes || [];
          if (resps.ownerDistricts) this.bidderDistricts = resps.ownerDistricts?.data || resps.ownerDistricts || [];
          if (resps.cities) this.cities = resps.cities?.data || resps.cities || [];
          this.cdr.detectChanges();
        },
      });
      }
    }

    const userId = String(d.userId ?? d.UserId ?? '').trim();
    const transferId = Number(d.id ?? d.Id ?? d.transferId ?? d.TransferId ?? 0);
    if (userId && Number.isSafeInteger(transferId) && transferId > 0) {
      this.loadTransferDocuments(userId, transferId);
    }

    this.cdr.detectChanges();
  }

  private loadTransferDocuments(userId: string, transferId: number): void {
    const propertyDocReverseMap: Record<number, string> = {};
    Object.entries(this.documentTypeMap).forEach(([key, typeId]) => {
      propertyDocReverseMap[typeId] = key;
    });
    const idDocReverseMap: Record<number, string> = {
      1: 'aadhaarProof',
      5: 'panProof',
    };

    this.transferService.GetTransferPropertyDocuments(userId, transferId).subscribe({
      next: (res: any) => {
        if (!res?.success || !Array.isArray(res.data)) return;
        res.data.forEach((item: any) => {
          const docKey = item.documentCategoryId === 2
            ? idDocReverseMap[item.documentTypeId]
            : item.documentCategoryId === 4
              ? propertyDocReverseMap[item.documentTypeId]
              : undefined;

          if (docKey && !this.uploadedDocData[docKey]) {
            this.uploadedDocData[docKey] = {
              userDocumentId: item.userDocumentId,
              storedFileName: item.storedFileName,
              relativePath: item.relativePath,
              fileUrl: item.fileUrl || item.relativePath,
            };
            const selectedControl = this.propertyForm.get(`${docKey}Selected`);
            if (selectedControl && !selectedControl.value) {
              selectedControl.setValue(true, { emitEvent: false });
            }
          }
        });
        this.cdr.detectChanges();
      },
    });
  }

  onDecisionChange(decision: 'approve' | 'reject'): void {
    this.activeDecision = decision;
    this.decisionForm.get('decision')?.setValue(decision);

    if (decision === 'reject') {
      this.remarksControl.setValidators([Validators.required, Validators.minLength(10)]);
    } else {
      this.remarksControl.clearValidators();
    }
    this.remarksControl.updateValueAndValidity();
    this.showValidationHint = false;
  }

  handleApprove(): void {
    this.onDecisionChange('approve');

    this.confirmationService.confirm({
      header: 'Confirm Approval',
      message: 'Are you sure you want to approve this transfer property verification?',
      icon: 'fa-solid fa-circle-question text-success fs-4 me-2',
      acceptLabel: 'Yes, Approve',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'btn btn-success px-3',
      rejectButtonStyleClass: 'btn btn-outline-secondary px-3',
      accept: () => {
        this.submitVerificationDecision('approve', '');
      },
    });
  }

  handleReject(): void {
    this.onDecisionChange('reject');

    if (this.remarksControl.invalid) {
      this.showValidationHint = true;
      return;
    }

    const returnTarget = this.workflowState.previousRole || 'the previous level';
    this.confirmationService.confirm({
      header: 'Confirm Rejection',
      message: `Are you sure you want to reject this transfer property verification and return it to ${returnTarget}?`,
      icon: 'fa-solid fa-circle-question text-danger fs-4 me-2',
      acceptLabel: 'Yes, Reject',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'btn btn-danger px-3',
      rejectButtonStyleClass: 'btn btn-outline-secondary px-3',
      accept: () => {
        this.submitVerificationDecision('sendback', this.remarksControl.value);
      },
    });
  }

  private submitVerificationDecision(decision: 'approve' | 'sendback', remarks: string): void {
    if (!this.verificationId) {
      this.toastr.error('Transfer verification ID is missing.', 'Error');
      return;
    }

    this.submittingDecision = true;
    const userId = this.getSessionUserId();
    const role = this.getVerificationRole();
    this.transferService.VerifyByClerkForTransfer({
      id: this.verificationId,
      decision,
      remarks,
      role,
      userId,
      modifiedBy: userId,
      modifiedDate: new Date().toISOString(),
      allotteeCode: this.propertyForm.get('allotteeCode')?.value || '',
    }).subscribe({
      next: (res: any) => {
        if (!(res?.success ?? res?.Success)) {
        this.submittingDecision = false;
          this.toastr.error(res?.message ?? res?.Message ?? 'Unable to update transfer verification.', 'Error');
          return;
        }

        this.submittingDecision = false;
        this.activeDecision = null;
        this.toastr.success(
          decision === 'approve'
            ? 'Transfer property approved.'
            : 'Transfer property returned with an objection.',
          decision === 'approve' ? 'Approved' : 'Objection'
        );
        if (decision === 'approve' && role === 'Clerk' && this.canBookTransferSlots) {
          this.openSlotModal();
        } else {
        this.goBackToVerification();
        }
      },
      error: (error: any) => {
        this.submittingDecision = false;
        console.error('Error submitting transfer verification decision:', error);
        this.toastr.error(
          error?.error?.message || 'Unable to update transfer verification.',
          'Error'
        );
        this.cdr.detectChanges();
      },
    });
  }

  private setVerificationStatus(
    statusId: number | string | null | undefined,
    statusName?: string,
    context?: TransferWorkflowContext
  ): void {
    const resolvedContext = context ?? {
      roleName: this.propertyData?.roleName ?? this.propertyData?.RoleName ?? null,
      modifiedUserName: this.propertyData?.modifiedUserName ?? this.propertyData?.ModifiedUserName ?? null,
      label: this.propertyData?.label ?? this.propertyData?.Label ?? null,
    };
    this.workflowState = resolveTransferWorkflowState(
      statusId,
      statusName,
      this.loggedInApprovalRoles,
      this.statusMasterNames,
      resolvedContext
    );
    this.verificationStatusId = this.workflowState.statusId;
    if (this.workflowState.isObjection) {
      this.verificationStatus = 'objection';
    } else if (this.workflowState.canCurrentUserAct) {
      this.verificationStatus = 'pending';
    } else {
      this.verificationStatus = 'verified';
    }
    this.activeDecision = null;
    this.showValidationHint = false;
  }

  private getVerificationRole(): TransferApprovalRole {
    if (
      this.workflowState.pendingRole &&
      this.workflowState.pendingRole !== 'User' &&
      this.loggedInApprovalRoles.includes(this.workflowState.pendingRole)
    ) {
      return this.workflowState.pendingRole;
    }
    return this.loggedInApprovalRoles[0] || 'Clerk';
  }

  private buildSlotProperty(): TransferSlotProperty {
    const data = this.propertyData ?? {};
    const propertyId = data.propertyId ?? data.PropertyId;
    return {
      id: this.verificationId ?? Number(data.id ?? data.Id ?? 0),
      propertyId: propertyId == null ? null : Number(propertyId),
      propertyCode: String(
        data.propertyCode ?? data.PropertyCode ?? data.allotteeCode ?? data.AllotteeCode ?? 'N/A'
      ),
      ownerName: String(data.currentOwnerName ?? data.CurrentOwnerName ?? data.allotteeName ?? 'N/A'),
      plotNumber: String(data.plotNo ?? data.PlotNo ?? ''),
    };
  }

  private openSlotModal(): void {
    if (!this.canBookTransferSlots) {
      return;
    }

    this.selectedSlotProperty = this.buildSlotProperty();
    this.slotDate = '';
    this.slotTime = '';
    this.slotSubmitted = false;
    this.isSlotModalOpen = true;
  }

  createSlot(): void {
    this.slotSubmitted = true;
    if (!this.canBookTransferSlots || !this.slotDate || !this.slotTime || this.isSlotSubmitting) {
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
      createdBy: this.getSessionUserId(),
      createdDate: new Date().toISOString(),
    }).subscribe({
      next: (response: any) => {
        if (!(response?.success ?? response?.Success)) {
          this.toastr.error(
            response?.message ?? response?.Message ?? 'Unable to create the transfer slot.',
            'Slot Not Created'
          );
          this.isSlotSubmitting = false;
          return;
        }

        this.toastr.success(`Slot created for ${this.slotDate} at ${this.slotTime}.`, 'Slot Created');
        this.closeSlotModal();
        this.goBackToVerification();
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

  cancelSlotBooking(): void {
    if (this.isSlotSubmitting) {
      return;
    }

    this.confirmationService.confirm({
      header: 'Cancel Slot Booking',
      message: 'Approval has succeeded, but no slot will be booked if you leave now. Continue?',
      icon: 'fa-solid fa-circle-question text-warning fs-4 me-2',
      acceptLabel: 'Yes, Leave',
      rejectLabel: 'Continue Booking',
      acceptButtonStyleClass: 'btn btn-warning px-3',
      rejectButtonStyleClass: 'btn btn-outline-secondary px-3',
      accept: () => {
        this.closeSlotModal();
        this.goBackToVerification();
      },
    });
  }

  private closeSlotModal(): void {
    this.isSlotModalOpen = false;
    this.selectedSlotProperty = null;
    this.slotSubmitted = false;
    this.isSlotSubmitting = false;
  }

  private goBackToVerification(): void {
    this.router.navigate(['/transfer-property-verification']);
  }

  private loadTransferTypes(): void {
    this.transferService.GetAllTrasferTypes().subscribe({
      next: (res: any) => {
        if (!res?.success || !Array.isArray(res.data)) {
          this.transferTypes = [];
          this.toastr.error(res?.message || 'Unable to load transfer types.', 'Error');
          return;
        }

        this.transferTypes = res.data;
      },
      error: () => {
        this.transferTypes = [];
        this.toastr.error('Unable to load transfer types.', 'Error');
      },
    });
  }

  // Loads the logged-in user's profile and pre-fills the editable owner information.
  private loadProfileAndPatchOwnerInfo(patchOwnerInfo = true): void {
    this.commonService.getProfileDetailsByUserId().subscribe({
      next: (res: any) => {
        const d = res?.data;
        if (!res?.success || !d) return;
        this.sessionId = String(d.userSessionId ?? '').trim();

        if (!patchOwnerInfo) return;

        // Name & contact 
        const fullName = [d.firstName, d.lastName]
          .filter((n: string) => n && n.trim())
          .join(' ');

        const fatherName = [d.fatherHusbandFirstName, d.fatherHusbandLastName]
          .filter((n: string) => n && n.trim())
          .join(' ');

        const patchValues: any = {
          currentOwnerName: fullName    || '',
          guardianName:     fatherName  || '',
          mobileNumber:     d.mobileNo  || '',
          email:            d.email     || '',
          address:          d.individualPlotStreetLandmark || '',
          aadhaarNumber:    this.normalizeAadhaarValue(d.identDocNumber || ''),
        };

        const stateId    = d.individualStateId    ?? null;
        const districtId = d.individualDistrictId ?? null;
        const cityId     = d.individualCityId     ?? null;

        if (stateId) {
          patchValues['state'] = stateId;
        }

        this.propertyForm.patchValue(patchValues, { emitEvent: false });
        this.maskPatchedAadhaar();

        //  Aadhaar card document: set uploadedDocData so the view-eye button appears
        if (d.identDocPath) {
          this.aadhaarDocPath = d.identDocPath;
          this.uploadedDocData['aadhaarProof'] = {
            userDocumentId: 0,
            storedFileName: d.identDocPath.split('/').pop() || 'aadhaar.jpg',
            relativePath:   d.identDocPath,
            fileUrl:        d.identDocPath,
          };
        }

        if (stateId) {
          this.loadOwnerDistricts(stateId, () => {
            if (districtId) {
              this.propertyForm.get('ownerDistrict')?.setValue(districtId, { emitEvent: false });
              this.loadCities(districtId, () => {
                if (cityId) {
                  this.propertyForm.get('city')?.setValue(cityId, { emitEvent: false });
                }
                this.cdr.detectChanges();
              });
            } else {
              this.cdr.detectChanges();
            }
          });
        } else {
          this.cdr.detectChanges();
        }
      },
      error: (err: any) => {
        // console.error('Could not pre-fill owner info from profile:', err);
      }
    });
  }


  get filteredDistricts(): any[] {
    if (!this.districtSearchText?.trim()) {
      return this.districts;
    }
    const query = this.districtSearchText.toLowerCase().trim();
    return this.districts
      .filter(d => (d?.districtName || d?.name || '').toLowerCase().includes(query))
      .sort((a, b) => {
        const nameA = (a?.districtName || a?.name || '').toLowerCase();
        const nameB = (b?.districtName || b?.name || '').toLowerCase();
        const aStarts = nameA.startsWith(query);
        const bStarts = nameB.startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return nameA.localeCompare(nameB);
      });
  }

  get filteredMarketCommittees(): any[] {
    if (!this.marketCommitteeSearchText?.trim()) {
      return this.marketCommittees;
    }
    const query = this.marketCommitteeSearchText.toLowerCase().trim();
    return this.marketCommittees
      .filter(c => (c?.marketCommitteeName || c?.name || c?.branchName || '').toLowerCase().includes(query))
      .sort((a, b) => {
        const nameA = (a?.marketCommitteeName || a?.name || a?.branchName || '').toLowerCase();
        const nameB = (b?.marketCommitteeName || b?.name || b?.branchName || '').toLowerCase();
        const aStarts = nameA.startsWith(query);
        const bStarts = nameB.startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return nameA.localeCompare(nameB);
      });
  }

  get filteredMandis(): any[] {
    if (!this.mandiSearchText?.trim()) {
      return this.mandis;
    }
    const query = this.mandiSearchText.toLowerCase().trim();
    return this.mandis
      .filter(m => (m?.mandiName || m?.name || '').toLowerCase().includes(query))
      .sort((a, b) => {
        const nameA = (a?.mandiName || a?.name || '').toLowerCase();
        const nameB = (b?.mandiName || b?.name || '').toLowerCase();
        const aStarts = nameA.startsWith(query);
        const bStarts = nameB.startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return nameA.localeCompare(nameB);
      });
  }

  get filteredPlotTypes(): any[] {
    if (!this.plotTypeSearchText?.trim()) {
      return this.plotTypes;
    }
    const query = this.plotTypeSearchText.toLowerCase().trim();
    return this.plotTypes
      .filter(t => (t?.plotType || t?.plotTypeName || t?.name || String(t)).toLowerCase().includes(query))
      .sort((a, b) => {
        const nameA = (a?.plotType || a?.plotTypeName || a?.name || String(a)).toLowerCase();
        const nameB = (b?.plotType || b?.plotTypeName || b?.name || String(b)).toLowerCase();
        const aStarts = nameA.startsWith(query);
        const bStarts = nameB.startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return nameA.localeCompare(nameB);
      });
  }

  get filteredPlotNumbers(): any[] {
    if (!this.plotNumberSearchText?.trim()) {
      return this.plotNumbers;
    }
    const query = this.plotNumberSearchText.toLowerCase().trim();
    return this.plotNumbers
      .filter(p => String(p?.plotNo ?? p?.plotNumber ?? p ?? '').toLowerCase().includes(query))
      .sort((a, b) => {
        const nameA = String(a?.plotNo ?? a?.plotNumber ?? a ?? '').toLowerCase();
        const nameB = String(b?.plotNo ?? b?.plotNumber ?? b ?? '').toLowerCase();
        const aStarts = nameA.startsWith(query);
        const bStarts = nameB.startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return nameA.localeCompare(nameB);
      });
  }

  get filteredPlotSizes(): any[] {
    if (!this.plotSizeSearchText?.trim()) {
      return this.plotSizes;
    }
    const query = this.plotSizeSearchText.toLowerCase().trim();
    return this.plotSizes
      .filter(s => String(s?.plotSize ?? s?.size ?? s ?? '').toLowerCase().includes(query))
      .sort((a, b) => {
        const nameA = String(a?.plotSize ?? a?.size ?? a ?? '').toLowerCase();
        const nameB = String(b?.plotSize ?? b?.size ?? b ?? '').toLowerCase();
        const aStarts = nameA.startsWith(query);
        const bStarts = nameB.startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return nameA.localeCompare(nameB);
      });
  }

  get filteredStates(): any[] {
    if (!this.stateSearchText?.trim()) {
      return this.states;
    }
    const query = this.stateSearchText.toLowerCase().trim();
    return this.states
      .filter(s => (s?.stateName || s?.name || '').toLowerCase().includes(query))
      .sort((a, b) => {
        const nameA = (a?.stateName || a?.name || '').toLowerCase();
        const nameB = (b?.stateName || b?.name || '').toLowerCase();
        const aStarts = nameA.startsWith(query);
        const bStarts = nameB.startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return nameA.localeCompare(nameB);
      });
  }

  get filteredOwnerDistricts(): any[] {
    const list = this.bidderDistricts;
    if (!this.ownerDistrictSearchText?.trim()) {
      return list;
    }
    const query = this.ownerDistrictSearchText.toLowerCase().trim();
    return list
      .filter(d => (d?.districtName || d?.name || '').toLowerCase().includes(query))
      .sort((a, b) => {
        const nameA = (a?.districtName || a?.name || '').toLowerCase();
        const nameB = (b?.districtName || b?.name || '').toLowerCase();
        const aStarts = nameA.startsWith(query);
        const bStarts = nameB.startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return nameA.localeCompare(nameB);
      });
  }

  get filteredCities(): any[] {
    if (!this.citySearchText?.trim()) {
      return this.cities;
    }
    const query = this.citySearchText.toLowerCase().trim();
    return this.cities
      .filter(c => (c?.cityName || c?.name || '').toLowerCase().includes(query))
      .sort((a, b) => {
        const nameA = (a?.cityName || a?.name || '').toLowerCase();
        const nameB = (b?.cityName || b?.name || '').toLowerCase();
        const aStarts = nameA.startsWith(query);
        const bStarts = nameB.startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return nameA.localeCompare(nameB);
      });
  }

  // District Dropdown
  toggleDistrictDropdown(event: Event) {
    if (this.isViewMode) return;
    event.stopPropagation();
    if (!this.isDistrictDropdownOpen) {
      this.closeAllDropdowns();
      this.isDistrictDropdownOpen = true;
      this.districtSearchText = '';
    }
  }

  onDistrictSearch(event: Event) {
    const input = event.target as HTMLInputElement;
    this.districtSearchText = input.value;
    this.isDistrictDropdownOpen = true;
  }

  selectDistrict(districtId: any) {
    this.propertyForm.get('districtId')?.setValue(districtId);
    this.propertyForm.get('districtId')?.markAsTouched();
    this.isDistrictDropdownOpen = false;
    this.districtSearchText = '';
  }

  getSelectedDistrictName(): string {
    const value = this.propertyForm?.get('districtId')?.value;
    if (value === undefined || value === null || value === '') return '';
    const selected = this.districts?.find(d => String(d.districtId) === String(value));
    return selected ? selected.districtName : (this.isViewMode ? (this.propertyData?.districtName || '') : '');
  }

  isDistrictSelected(item: any): boolean {
    const value = this.propertyForm?.get('districtId')?.value;
    if (value === undefined || value === null || value === '') return false;
    return String(item?.districtId) === String(value);
  }

  // Market Committee Dropdown
  toggleMarketCommitteeDropdown(event: Event) {
    if (this.isViewMode) return;
    event.stopPropagation();
    if (!this.isMarketCommitteeDropdownOpen) {
      this.closeAllDropdowns();
      this.isMarketCommitteeDropdownOpen = true;
      this.marketCommitteeSearchText = '';
    }
  }

  onMarketCommitteeSearch(event: Event) {
    const input = event.target as HTMLInputElement;
    this.marketCommitteeSearchText = input.value;
    this.isMarketCommitteeDropdownOpen = true;
  }

  selectMarketCommittee(branchId: any) {
    this.propertyForm.get('branchId')?.setValue(branchId);
    this.propertyForm.get('branchId')?.markAsTouched();
    this.isMarketCommitteeDropdownOpen = false;
    this.marketCommitteeSearchText = '';
  }

  getSelectedMarketCommitteeName(): string {
    const value = this.propertyForm?.get('branchId')?.value;
    if (value === undefined || value === null || value === '') return '';
    const selected = this.marketCommittees?.find(c => {
      const id = c?.marketCommitteeId ?? c?.id ?? c?.branchId;
      return String(id) === String(value);
    });
    if (!selected) return this.isViewMode ? (this.propertyData?.branchName || '') : '';
    return selected.marketCommitteeName ?? selected.name ?? selected.branchName ?? selected;
  }

  isMarketCommitteeSelected(item: any): boolean {
    const value = this.propertyForm?.get('branchId')?.value;
    if (value === undefined || value === null || value === '') return false;
    const id = item?.marketCommitteeId ?? item?.id ?? item?.branchId;
    return String(id) === String(value);
  }

  // Mandi Dropdown
  toggleMandiDropdown(event: Event) {
    if (this.isViewMode) return;
    event.stopPropagation();
    if (!this.isMandiDropdownOpen) {
      this.closeAllDropdowns();
      this.isMandiDropdownOpen = true;
      this.mandiSearchText = '';
    }
  }

  onMandiSearch(event: Event) {
    const input = event.target as HTMLInputElement;
    this.mandiSearchText = input.value;
    this.isMandiDropdownOpen = true;
  }

  selectMandi(mandiId: any) {
    this.propertyForm.get('mandiId')?.setValue(mandiId);
    this.propertyForm.get('mandiId')?.markAsTouched();
    this.isMandiDropdownOpen = false;
    this.mandiSearchText = '';
  }

  getSelectedMandiName(): string {
    const value = this.propertyForm?.get('mandiId')?.value;
    if (value === undefined || value === null || value === '') return '';
    const selected = this.mandis?.find(m => {
      const id = m?.mandiId ?? m?.id ?? m;
      return String(id) === String(value);
    });
    if (!selected) return this.isViewMode ? (this.propertyData?.mandiName || '') : '';
    return selected.mandiName ?? selected.name ?? selected;
  }

  isMandiSelected(item: any): boolean {
    const value = this.propertyForm?.get('mandiId')?.value;
    if (value === undefined || value === null || value === '') return false;
    const id = item?.mandiId ?? item?.id ?? item;
    return String(id) === String(value);
  }

  // Plot Type Dropdown
  togglePlotTypeDropdown(event: Event) {
    if (this.isViewMode) return;
    event.stopPropagation();
    if (!this.isPlotTypeDropdownOpen) {
      this.closeAllDropdowns();
      this.isPlotTypeDropdownOpen = true;
      this.plotTypeSearchText = '';
    }
  }

  onPlotTypeSearch(event: Event) {
    const input = event.target as HTMLInputElement;
    this.plotTypeSearchText = input.value;
    this.isPlotTypeDropdownOpen = true;
  }

  selectPlotType(val: any) {
    this.propertyForm.get('plotTypeId')?.setValue(val);
    this.propertyForm.get('plotTypeId')?.markAsTouched();
    this.isPlotTypeDropdownOpen = false;
    this.plotTypeSearchText = '';
  }

  getSelectedPlotTypeName(): string {
    const value = this.propertyForm?.get('plotTypeId')?.value;
    if (value === undefined || value === null || value === '') return '';
    const selected = this.plotTypes?.find(t => {
      const id = t?.plotTypeId ?? t?.id ?? t;
      return String(id) === String(value);
    });
    if (!selected) return this.isViewMode ? (this.propertyData?.plotType || '') : '';
    return selected.plotType ?? selected.plotTypeName ?? selected.name ?? selected;
  }

  isPlotTypeSelected(item: any): boolean {
    const value = this.propertyForm?.get('plotTypeId')?.value;
    if (value === undefined || value === null || value === '') return false;
    const id = item?.plotTypeId ?? item?.id ?? item;
    return String(id) === String(value);
  }

  // Plot Number Dropdown
  togglePlotNumberDropdown(event: Event) {
    if (this.isViewMode) return;
    event.stopPropagation();
    if (!this.isPlotNumberDropdownOpen) {
      this.closeAllDropdowns();
      this.isPlotNumberDropdownOpen = true;
      this.plotNumberSearchText = '';
    }
  }

  onPlotNumberSearch(event: Event) {
    const input = event.target as HTMLInputElement;
    this.plotNumberSearchText = input.value;
    this.isPlotNumberDropdownOpen = true;
  }

  selectPlotNumber(val: any) {
    this.propertyForm.get('plotNumber')?.setValue(val);
    this.propertyForm.get('plotNumber')?.markAsTouched();
    this.isPlotNumberDropdownOpen = false;
    this.plotNumberSearchText = '';
  }

  getSelectedPlotNumberName(): string {
    const value = this.propertyForm?.get('plotNumber')?.value;
    if (value === undefined || value === null || value === '') return '';
    const selected = this.plotNumbers?.find(p => {
      const id = p?.plotNo ?? p?.plotNumber ?? p?.id ?? p;
      return String(id) === String(value);
    });
    if (!selected) return String(value);
    return String(selected.plotNo ?? selected.plotNumber ?? selected);
  }

  isPlotNumberSelected(item: any): boolean {
    const value = this.propertyForm?.get('plotNumber')?.value;
    if (value === undefined || value === null || value === '') return false;
    const id = item?.plotNo ?? item?.plotNumber ?? item?.id ?? item;
    return String(id) === String(value);
  }

  // Plot Size Dropdown
  togglePlotSizeDropdown(event: Event) {
    if (this.isViewMode) return;
    event.stopPropagation();
    if (!this.isPlotSizeDropdownOpen) {
      this.closeAllDropdowns();
      this.isPlotSizeDropdownOpen = true;
      this.plotSizeSearchText = '';
    }
  }

  onPlotSizeSearch(event: Event) {
    const input = event.target as HTMLInputElement;
    this.plotSizeSearchText = input.value;
    this.isPlotSizeDropdownOpen = true;
  }

  selectPlotSize(val: any) {
    this.propertyForm.get('plotSize')?.setValue(val);
    this.propertyForm.get('plotSize')?.markAsTouched();
    this.isPlotSizeDropdownOpen = false;
    this.plotSizeSearchText = '';
  }

  getSelectedPlotSizeName(): string {
    const value = this.propertyForm?.get('plotSize')?.value;
    if (value === undefined || value === null || value === '') return '';
    const selected = this.plotSizes?.find(s => {
      const id = s?.plotSize ?? s?.size ?? s?.id ?? s;
      return String(id) === String(value);
    });
    if (!selected) return String(value);
    return String(selected.plotSize ?? selected.size ?? selected);
  }

  isPlotSizeSelected(item: any): boolean {
    const value = this.propertyForm?.get('plotSize')?.value;
    if (value === undefined || value === null || value === '') return false;
    const id = item?.plotSize ?? item?.size ?? item?.id ?? item;
    return String(id) === String(value);
  }

  // State Dropdown
  toggleStateDropdown(event: Event) {
    if (this.isOwnerInfoReadOnly) return;
    event.stopPropagation();
    if (!this.isStateDropdownOpen) {
      this.closeAllDropdowns();
      this.isStateDropdownOpen = true;
      this.stateSearchText = '';
    }
  }

  onStateSearch(event: Event) {
    const input = event.target as HTMLInputElement;
    this.stateSearchText = input.value;
    this.isStateDropdownOpen = true;
  }

  selectState(stateId: any) {
    this.propertyForm.get('state')?.setValue(stateId);
    this.propertyForm.get('state')?.markAsTouched();
    this.isStateDropdownOpen = false;
    this.stateSearchText = '';
  }

  getSelectedStateName(): string {
    const value = this.propertyForm?.get('state')?.value;
    if (value === undefined || value === null || value === '') return '';
    const selected = this.states?.find(s => String(s.stateId || s.id || s) === String(value));
    return selected ? (selected.stateName || selected.name || selected) : (this.isViewMode ? (this.propertyData?.ownerStateName || '') : '');
  }

  isStateSelected(item: any): boolean {
    const value = this.propertyForm?.get('state')?.value;
    if (value === undefined || value === null || value === '') return false;
    return String(item?.stateId || item?.id || item) === String(value);
  }

  // Owner District Dropdown
  toggleOwnerDistrictDropdown(event: Event) {
    if (this.isOwnerInfoReadOnly) return;
    event.stopPropagation();
    if (!this.isOwnerDistrictDropdownOpen) {
      this.closeAllDropdowns();
      this.isOwnerDistrictDropdownOpen = true;
      this.ownerDistrictSearchText = '';
    }
  }

  onOwnerDistrictSearch(event: Event) {
    const input = event.target as HTMLInputElement;
    this.ownerDistrictSearchText = input.value;
    this.isOwnerDistrictDropdownOpen = true;
  }

  selectOwnerDistrict(districtId: any) {
    this.propertyForm.get('ownerDistrict')?.setValue(districtId);
    this.propertyForm.get('ownerDistrict')?.markAsTouched();
    this.isOwnerDistrictDropdownOpen = false;
    this.ownerDistrictSearchText = '';
  }

  getSelectedOwnerDistrictName(): string {
    const value = this.propertyForm?.get('ownerDistrict')?.value;
    if (value === undefined || value === null || value === '') return '';
    const list = this.bidderDistricts;
    const selected = list?.find(d => String(d.districtId || d.id || d) === String(value));
    return selected ? (selected.districtName || selected.name || selected) : (this.isViewMode ? (this.propertyData?.ownerDistrtictName || '') : '');
  }

  isOwnerDistrictSelected(item: any): boolean {
    const value = this.propertyForm?.get('ownerDistrict')?.value;
    if (value === undefined || value === null || value === '') return false;
    return String(item?.districtId || item?.id || item) === String(value);
  }

  // City Dropdown
  toggleCityDropdown(event: Event) {
    if (this.isOwnerInfoReadOnly) return;
    event.stopPropagation();
    if (!this.isCityDropdownOpen) {
      this.closeAllDropdowns();
      this.isCityDropdownOpen = true;
      this.citySearchText = '';
    }
  }

  onCitySearch(event: Event) {
    const input = event.target as HTMLInputElement;
    this.citySearchText = input.value;
    this.isCityDropdownOpen = true;
  }

  selectCity(cityId: any) {
    this.propertyForm.get('city')?.setValue(cityId);
    this.propertyForm.get('city')?.markAsTouched();
    this.isCityDropdownOpen = false;
    this.citySearchText = '';
  }

  getSelectedCityName(): string {
    const value = this.propertyForm?.get('city')?.value;
    if (value === undefined || value === null || value === '' || value === 0 || value === '0') return '';
    const selected = this.cities?.find(c => {
      const id = c?.cityId ?? c?.CityId ?? c?.id ?? c?.Id ?? c;
      return String(id) === String(value);
    });
    if (!selected) return this.isViewMode ? (this.propertyData?.ownerCityName || '') : '';
    return selected.cityName ?? selected.CityName ?? selected.name ?? selected.Name ?? selected;
  }

  isCitySelected(item: any): boolean {
    const value = this.propertyForm?.get('city')?.value;
    if (value === undefined || value === null || value === '' || value === 0 || value === '0') return false;
    const id = item?.cityId ?? item?.CityId ?? item?.id ?? item?.Id ?? item;
    return String(id) === String(value);
  }

  loadDistricts(callback?: () => void) {
    this.service.getPropertyDistricts().subscribe({
      next: (res: any) => {
        this.districts = res.data || res || [];
        if (callback) callback();
      },
      error: (err: any) => {
        // console.error('Error fetching property districts:', err);
      }
    });
  }

  loadStates() {
    this.commonService.getAllStates().subscribe({
      next: (res: any) => {
        this.states = res.data || [];
      },
      error: (err: any) => {
        // console.error('Error fetching states:', err);
      }
    });
  }

  loadOwnerDistricts(stateId: any, callback?: () => void): void {
    this.commonService.getAllDistrict(stateId).subscribe({
      next: (res: any) => {
        this.bidderDistricts = res?.data || res || [];
        if (callback) callback();
      },
      error: () => {
        this.bidderDistricts = [];
        if (callback) callback();
      }
    });
  }

  loadMarketCommittees(districtId: any, callback?: () => void) {
    if (!districtId) {
      this.marketCommittees = [];
      if (callback) callback();
      return;
    }
    this.service.getPropertyMandiBranchesByDistrict(districtId).subscribe({
      next: (res: any) => {
        this.marketCommittees = res?.data || res || [];
        if (callback) callback();
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        // console.error('Error fetching market committees:', err);
        this.marketCommittees = [];
        if (callback) callback();
      }
    });
  }

  loadMandis(branchId: any, callback?: () => void) {
    if (!branchId) {
      this.mandis = [];
      if (callback) callback();
      return;
    }
    this.service.getPropertyMandiBranchesByBranchId(branchId).subscribe({
      next: (res: any) => {
        this.mandis = res?.data || res || [];
        if (callback) callback();
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        // console.error('Error fetching mandis:', err);
        this.mandis = [];
        if (callback) callback();
      }
    });
  }

  loadCities(districtId: any, callback?: () => void) {
    this.commonService.GetAllCityByDistrictID(districtId).subscribe({
      next: (res: any) => {
        this.cities = res.data || [];
        if (callback) callback();
      },
      error: (err: any) => {
        // console.error('Error fetching cities:', err);
      }
    });
  }

  loadPlotTypes(mandiId?: any, callback?: () => void) {
    if (!mandiId) {
      this.plotTypes = [];
      if (callback) callback();
      return;
    }
    this.service.getPropertyPlotTypesAsync(mandiId).subscribe({
      next: (res: any) => {
        this.plotTypes = res?.data || res || [];
        if (callback) callback();
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        // console.error('Error fetching plot types by mandi:', err);
        this.plotTypes = [];
        if (callback) callback();
      }
    });
  }

  loadPlotNumbers(mandiId?: any, plotTypeId?: any, callback?: () => void) {
    const currentMandiId = mandiId ?? this.propertyForm.get('mandiId')?.value;
    const currentPlotTypeId = plotTypeId ?? this.propertyForm.get('plotTypeId')?.value;

    if (!currentMandiId || !currentPlotTypeId) {
      this.plotNumbers = [];
      if (callback) callback();
      return;
    }
    this.service.getPlotsByPlotTypesAsync(currentMandiId, currentPlotTypeId).subscribe({
      next: (res: any) => {
        this.plotNumbers = res?.data || res || [];
        if (callback) callback();
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        // console.error('Error fetching plot numbers by plot type:', err);
        this.plotNumbers = [];
        if (callback) callback();
      }
    });
  }

  clearOwnerInformation(): void {
    this.propertyData = null;
    this.isOwnerInfoReadOnly = false;
    this.aadhaarDocPath = null;
    this.panDocPath = null;
    this.passportDocPath = null;
    this.addrDocPath = null;
    this.cities = [];
    this.bidderDistricts = [];

    const clearPatch: any = {
      allotteeCode: '',
      currentOwnerName: '',
      guardianName: '',
      mobileNumber: '',
      email: '',
      state: '',
      ownerDistrict: '',
      city: '',
      address: '',
      aadhaarNumber: '',
      panNo: ''
    };

    this.commonDocuments.forEach((doc) => {
      clearPatch[`${doc.key}Selected`] = false;
      clearPatch[`${doc.key}File`] = null;
    });

    this.propertyForm.patchValue(clearPatch, { emitEvent: false });
    this.cdr.detectChanges();
  }

  loadPlotSizes(plotNo?: any, mandiId?: any, plotTypeId?: any, callback?: () => void) {
    const currentMandiId = mandiId ?? this.propertyForm.get('mandiId')?.value;
    const currentPlotTypeId = plotTypeId ?? this.propertyForm.get('plotTypeId')?.value;
    const currentPlotNo = plotNo ?? this.propertyForm.get('plotNumber')?.value;

    this.propertyForm.get('plotSize')?.setValue('', { emitEvent: false });
    this.plotSizes = [];

    if (!currentPlotNo || !currentMandiId || !currentPlotTypeId) {
      if (callback) callback();
      return;
    }

    this.userService.GetMandiPlotSizeByPlotNo(currentMandiId, currentPlotTypeId, currentPlotNo).subscribe({
      next: (res: any) => {
        this.plotSizes = res?.data || res || [];
        this.cdr.detectChanges();
        if (callback) callback();
      },
      error: (err: any) => {
        this.plotSizes = [];
        this.propertyForm.get('plotSize')?.setValue('', { emitEvent: false });
        if (callback) callback();
      }
    });
  }

  viewDocument(filePath?: string | null, controlName?: string) {
    if (controlName) {
      const docKey = controlName.replace(/File$/, '');
      if (this.uploadedDocData[docKey]?.relativePath) {
        filePath = this.uploadedDocData[docKey].relativePath;
      }
    }
    const file = controlName ? (this.propertyForm.get(controlName)?.value as File | null) : null;
    if (file && file instanceof File) {
      const fileUrl = URL.createObjectURL(file);
      window.open(fileUrl, '_blank');
      return;
    }
    if (filePath) {
      window.open(this.getDocumentUrl(filePath), '_blank');
    } else {
      this.toastr.info('No document available to view.', 'Info');
    }
  }

  getDocumentPath(documentKey: string): string | null {
    const document = this.uploadedDocData[documentKey];
    return document?.relativePath || document?.fileUrl || null;
  }

  isDocumentUploaded(documentKey: string): boolean {
    return !!this.propertyForm.get(`${documentKey}Selected`)?.value
      || !!this.getDocumentPath(documentKey);
  }

  private getDocumentUrl(filePath: string): string {
    let normalizedPath = filePath.replace(/\\/g, '/');
    const documentRoot = 'colonizationdocuments/';
    const rootIndex = normalizedPath.toLowerCase().indexOf(documentRoot);

    if (rootIndex >= 0) {
      normalizedPath = normalizedPath.substring(rootIndex + documentRoot.length);
    } else if (/^https?:\/\//i.test(normalizedPath)) {
      normalizedPath = new URL(normalizedPath).pathname.replace(/^\/+/, '');
    }

    normalizedPath = normalizedPath.replace(/^\/+/, '');
    return `${environment.documentBaseUrl.replace(/\/+$/, '')}/ColonizationDocuments/${normalizedPath}`;
  }

  private normalizeAadhaarValue(value: unknown): string {
    return String(value ?? '').replace(/\D/g, '').slice(0, 12);
  }

  onAadhaarInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = this.normalizeAadhaarValue(input.value);
    this.propertyForm.get('aadhaarNumber')?.setValue(digits, { emitEvent: false });
    input.value = digits;
  }

  showAadhaarInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = this.normalizeAadhaarValue(this.propertyForm.get('aadhaarNumber')?.value);
  }

  maskAadhaarInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = this.normalizeAadhaarValue(this.propertyForm.get('aadhaarNumber')?.value);
    input.value = digits ? `XXXXXXXX ${digits.slice(-4)}` : '';
  }

  private maskPatchedAadhaar(): void {
    setTimeout(() => {
      const input = this.aadhaarNumberInput?.nativeElement;
      const digits = this.normalizeAadhaarValue(this.propertyForm.get('aadhaarNumber')?.value);
      if (input) {
        input.value = digits ? `XXXXXXXX ${digits.slice(-4)}` : '';
      }
    });
  }

  isInvalid(controlName: string): boolean {
    const control = this.propertyForm.get(controlName);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  onTransferTypeChange(event?: Event | string): void {
    let val = '';
    if (typeof event === 'string') {
      val = event;
    } else if (event && (event.target as HTMLSelectElement)) {
      val = (event.target as HTMLSelectElement).value;
    } else {
      val = this.propertyForm.get('transferType')?.value || '';
    }

    this.selectedTransferType = val;
    this.propertyForm.get('transferType')?.setValue(val, { emitEvent: false });
    this.propertyForm.get('transferType')?.markAsDirty();

    if (this.selectedTransferType === '2') {
      this.propertyForm.get('deathWillOption')?.setValidators([Validators.required]);
    } else {
      this.selectedWillOption = '';
      this.propertyForm.get('deathWillOption')?.clearValidators();
      this.propertyForm.get('deathWillOption')?.setValue('', { emitEvent: false });
    }
    this.propertyForm.get('deathWillOption')?.updateValueAndValidity({ emitEvent: false });

    this.cleanupInactiveDocumentControls();
    this.propertyForm.updateValueAndValidity();
    this.cdr.detectChanges();
  }

  onWillOptionChange(option: string): void {
    this.selectedWillOption = option;
    this.propertyForm.get('deathWillOption')?.setValue(option, { emitEvent: false });
    this.propertyForm.get('deathWillOption')?.markAsDirty();
    this.propertyForm.get('deathWillOption')?.updateValueAndValidity({ emitEvent: false });

    this.cleanupInactiveDocumentControls();
    this.propertyForm.updateValueAndValidity();
    this.cdr.detectChanges();
  }

  private cleanupInactiveDocumentControls(): void {
    const activeKeys = new Set(this.documents.map((d) => d.key));

    this.commonDocuments.forEach((doc) => {
      if (!activeKeys.has(doc.key)) {
        this.propertyForm.get(`${doc.key}Selected`)?.setValue(false, { emitEvent: false });
        this.propertyForm.get(`${doc.key}Selected`)?.setErrors(null);

        this.propertyForm.get(`${doc.key}File`)?.setValue(null, { emitEvent: false });
        this.propertyForm.get(`${doc.key}File`)?.setErrors(null);

        delete this.uploadedDocData[doc.key];

        const fileInput = document.getElementById(`${doc.key}File`) as HTMLInputElement | null;
        if (fileInput) {
          fileInput.value = '';
        }
      }
    });
  }

  isTransferTypeInvalid(): boolean {
    const ctrl = this.propertyForm.get('transferType');
    return !!ctrl && ctrl.invalid && (ctrl.dirty || ctrl.touched);
  }

  hasWillOptionError(): boolean {
    const ctrl = this.propertyForm.get('deathWillOption');
    return (
      this.selectedTransferType === '2' &&
      !this.selectedWillOption &&
      (!!ctrl?.touched || !!ctrl?.dirty || !!this.propertyForm.touched)
    );
  }

  hasDocumentError(): boolean {
    return !!this.propertyForm.hasError('documentRequired') && (this.propertyForm.dirty || this.propertyForm.touched);
  }

  //validation for form submission
  private getSubmitValidationIssues(): string[] {
    const issues = new Set<string>();
    const labels: Record<string, string> = {
      transferType: 'Transfer type',
      districtId: 'District',
      branchId: 'Market committee',
      mandiId: 'Mandi',
      plotNumber: 'Plot number',
      plotTypeId: 'Plot type',
      plotSize: 'Plot size',
      currentOwnerName: 'Current owner name',
      guardianName: 'Father/Husband name',
      mobileNumber: 'Mobile number',
      email: 'Email',
      state: 'State',
      ownerDistrict: 'Owner district',
      city: 'Owner city',
      address: 'Address',
      aadhaarNumber: 'Aadhaar number',
      panNo: 'PAN number',
      deathWillOption: 'Will option',
    };

    Object.entries(this.propertyForm.controls).forEach(([controlName, control]) => {
      if (!control.invalid) {
        return;
      }

      const documentKey = controlName.endsWith('File')
        ? controlName.slice(0, -'File'.length)
        : '';
      const label = documentKey
        ? this.commonDocuments.find((document) => document.key === documentKey)?.label ?? documentKey
        : labels[controlName] ?? controlName;

      if (control.hasError('fileType')) {
        issues.add(`${label} must be a JPEG, JPG, PNG, or PDF file.`);
      } else if (control.hasError('required')) {
        issues.add(`${label} is required.`);
      } else if (controlName === 'mobileNumber' && control.hasError('pattern')) {
        issues.add('Mobile number must contain 10 digits and cannot start with 0.');
      } else if (controlName === 'email' && control.hasError('email')) {
        issues.add('Enter a valid email address.');
      } else if (controlName === 'aadhaarNumber' && control.hasError('pattern')) {
        issues.add('Aadhaar number must contain 12 digits.');
      } else if (controlName === 'panNo' && control.hasError('pattern')) {
        issues.add('Enter a valid PAN number.');
      } else {
        issues.add(`${label} is invalid.`);
      }
    });

    if (this.propertyForm.hasError('documentRequired')) {
      const eligibleDocuments = this.documents
        .filter((document) => document.requiredForTransferType)
        .map((document) => document.label);
      issues.add(
        eligibleDocuments.length
          ? `Upload at least one required document: ${eligibleDocuments.join(', ')}.`
          : 'Upload at least one required document for this transfer type.'
      );
    }

    return Array.from(issues);
  }

  fileName(controlName: string): string {
    const file = this.propertyForm.get(controlName)?.value as File | null;
    return file?.name ?? 'No file chosen';
  }

  private getUploadedDocumentId(key: string): number | null {
    const id = Number(this.uploadedDocData[key]?.userDocumentId);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  onFileChange(event: Event, controlName: string, docKey?: string): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    const control = this.propertyForm.get(controlName);

    control?.setValue(file);
    control?.markAsDirty();
    control?.markAsTouched();
    control?.updateValueAndValidity();

    if (!docKey && controlName.endsWith('File')) {
      docKey = controlName.replace(/File$/, '');
    }

    if (file && control?.hasError('fileType')) {
      if (docKey) {
        delete this.uploadedDocData[docKey];
      }
      this.toastr.warning('JPEG, JPG, PNG or PDF files only.', 'Invalid File Type');
      return;
    }

    if (file && docKey) {
      delete this.uploadedDocData[docKey];
    }

    if (file && docKey && (this.documentTypeMap[docKey] || this.identificationDocumentMap[docKey])) {
      const selectedControl = this.propertyForm.get(`${docKey}Selected`);
      if (selectedControl && !selectedControl.value) {
        selectedControl.setValue(true);
      }

      const documentNumber = docKey === 'aadhaarProof'
        ? this.normalizeAadhaarValue(this.propertyForm.get('aadhaarNumber')?.value)
        : docKey === 'panProof'
          ? String(this.propertyForm.get('panNo')?.value || '').trim().toUpperCase()
          : '';

      if (docKey === 'aadhaarProof' && !/^\d{12}$/.test(documentNumber)) {
        control?.setValue(null);
        input.value = '';
        this.toastr.warning('Enter a valid 12 digit Aadhaar number before uploading the card.', 'Aadhaar Number Required');
        return;
      }

      if (docKey === 'panProof' && !/^[A-Z]{5}\d{4}[A-Z]$/i.test(documentNumber)) {
        control?.setValue(null);
        input.value = '';
        this.toastr.warning('Enter a valid PAN number before uploading the card.', 'PAN Number Required');
        return;
      }

      const uploadSessionId = this.sessionId || this.getSessionUserId();
      if (!uploadSessionId) {
        this.toastr.error('User session is not available. Please try again.', 'Upload Error');
        return;
      }

      this.uploadingStates[docKey] = true;
      const isIdentificationDocument = !!this.identificationDocumentMap[docKey];
      const typeId = this.identificationDocumentMap[docKey] || this.documentTypeMap[docKey];

      const payload: FileUploadPayload = {
        file,
        documentCategoryId: isIdentificationDocument ? 2 : 4,
        documentTypeId: typeId,
        documentNumber,
        isTransfer: true,
        sessionId: uploadSessionId,
      };

      this.fileService.UploadFile(payload).subscribe({
        next: (response) => {
          this.uploadingStates[docKey!] = false;
          if (response?.success && response?.data) {
            this.uploadedDocData[docKey!] = {
              userDocumentId: response.data.userDocumentId,
              storedFileName: response.data.storedFileName,
              relativePath: response.data.relativePath,
              fileUrl: response.data.fileUrl || response.data.relativePath,
            };
            const docLabel = docKey === 'aadhaarProof'
              ? 'Aadhaar Card'
              : docKey === 'panProof'
                ? 'PAN Card'
                : this.documents.find(d => d.key === docKey)?.label || 'Document';
            this.toastr.success(`${docLabel} uploaded successfully.`, 'Upload Success');
          } else {
            this.toastr.error(response?.message || 'File upload failed.', 'Upload Error');
          }
          this.propertyForm.updateValueAndValidity();
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.uploadingStates[docKey!] = false;
          const msg = err?.error?.message || err?.message || 'Failed to upload document.';
          this.toastr.error(msg, 'Upload Error');
          this.cdr.detectChanges();
        }
      });
    } else if (!file && docKey) {
      delete this.uploadedDocData[docKey];
    }
  }

  onSubmit(): void {
    if (this.isSubmitting) {
      return;
    }

    const isAnyUploading = Object.values(this.uploadingStates).some(state => state);
    if (isAnyUploading) {
      this.toastr.info('Please wait, documents are still being uploaded.', 'Uploading');
      return;
    }

    this.propertyForm.markAllAsTouched();
    this.propertyForm.updateValueAndValidity();
    this.cdr.detectChanges();

    const formValue = this.propertyForm.value;
    const selectedDocumentsWithoutUpload = this.documents.filter((document) =>
      !!formValue[`${document.key}Selected`] && !this.getUploadedDocumentId(document.key)
    );
    const validationIssues = this.getSubmitValidationIssues();
    if (selectedDocumentsWithoutUpload.length) {
      validationIssues.push(
        `Finish uploading: ${selectedDocumentsWithoutUpload.map((document) => document.label).join(', ')}.`
      );
    }

    if (this.propertyForm.invalid || selectedDocumentsWithoutUpload.length) {
      this.toastr.warning(
        validationIssues.length ? validationIssues.join(' ') : 'Review the form and correct the highlighted fields.',
        'Validation Error'
      );
      return;
    }

    const selectedUploadKeys = new Set([
      ...this.documents
        .filter((document) => !!formValue[`${document.key}Selected`])
        .map((document) => document.key),
      ...['aadhaarProof', 'panProof'].filter((key) => !!this.getUploadedDocumentId(key)),
    ]);
    const uploadedIds = Array.from(new Set(
      Array.from(selectedUploadKeys)
        .map((key) => this.getUploadedDocumentId(key))
        .filter((id): id is number => id !== null)
    ));

    const isDocUploaded = (key: string): boolean =>
      Boolean(formValue[`${key}Selected`] && this.getUploadedDocumentId(key));

    const documentPayload: Record<string, boolean> = {};
    this.documents.forEach((document) => {
      const payloadField = this.documentPayloadFieldMap[document.key];
      if (payloadField) {
        documentPayload[payloadField] = isDocUploaded(document.key);
      }
    });

    const payload = {
      mandiId: Number(formValue.mandiId),
      branchId: Number(formValue.branchId),
      districtId: Number(formValue.districtId),
      plotTypeId: formValue.plotTypeId ? Number(formValue.plotTypeId) : null,
      plotSize: formValue.plotSize ? String(formValue.plotSize) : '',
      plotNo: formValue.plotNumber ? Number(formValue.plotNumber) : null,
      applicantId: this.getApplicantId(),
      currentOwnerName: formValue.currentOwnerName || '',
      fatherHusbandName: formValue.guardianName || '',
      mobileNumber: formValue.mobileNumber || '',
      email: formValue.email || '',
      ownerStateID: formValue.state ? Number(formValue.state) : 0,
      ownerDistrtictID: formValue.ownerDistrict ? Number(formValue.ownerDistrict) : 0,
      ownerCityID: formValue.city ? Number(formValue.city) : 0,
      address: formValue.address || '',
      aadhaarNumber: this.normalizeAadhaarValue(formValue.aadhaarNumber),
      panNumber: formValue.panNo ? String(formValue.panNo).trim().toUpperCase() : '',
      status: 1,
      userId: this.getSessionUserId(),
      createdBy: this.getSessionUserId(),
      createdDate: new Date().toISOString(),
      districtName: this.getSelectedDistrictName() || '',
      branchName: this.getSelectedMarketCommitteeName() || '',
      mandiName: this.getSelectedMandiName() || '',
      plotType: this.getSelectedPlotTypeName() || '',
      ownerStateName: this.getSelectedStateName() || '',
      ownerDistrtictName: this.getSelectedOwnerDistrictName() || '',
      ownerCityName: this.getSelectedCityName() || '',
      remarks: '',
      sessionId: this.sessionId || '',
      documentIds: uploadedIds,
      statusName: '',
      transferTypeID: this.selectedTransferType ? Number(this.selectedTransferType) : 0,
      ...documentPayload,
      ...(this.selectedTransferType === '2'
        ? { willOption: this.selectedWillOption === 'withWill' }
        : {}),
    };

    this.isSubmitting = true;
    this.transferService.SubmitTransfer(payload)
      .pipe(
        finalize(() => {
          this.isSubmitting = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res: any) => {
          if (res?.success) {
            this.toastr.success(res?.message || 'Property transfer submitted successfully.', 'Success');
            this.resetForm();
          } else {
            this.toastr.error(res?.message || 'Failed to submit property transfer.', 'Error');
          }
        },
        error: (err: any) => {
          const errorMsg = err?.error?.message || err?.error?.title || err?.message || 'Something went wrong while submitting property transfer.';
          this.toastr.error(errorMsg, 'Error');
        }
      });
  }

  private getSessionUserId(): string {
    try {
      const sessionStr = sessionStorage.getItem('cp_session');
      if (sessionStr) {
        const session = JSON.parse(sessionStr);
        const uId = session?.userId ?? session?.id;
        if (uId !== undefined && uId !== null && String(uId).trim() !== '') {
          return String(uId).trim();
        }
      }
    } catch {}

    try {
      const token = sessionStorage.getItem('token');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const tokenUserId = payload?.nameid || payload?.sub || payload?.UserId || payload?.userId || payload?.IdentityUserId || payload?.id;
        if (tokenUserId !== undefined && tokenUserId !== null && String(tokenUserId).trim() !== '') {
          return String(tokenUserId).trim();
        }
      }
    } catch {}

    const regUserId = sessionStorage.getItem('registered_user_id') || sessionStorage.getItem('userId');
    if (regUserId && String(regUserId).trim() !== '') {
      return String(regUserId).trim();
    }
    return '';
  }

  private getApplicantId(): number {
    try {
      const token = sessionStorage.getItem('token');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const applicantIdClaim = payload?.ApplicantId || payload?.applicantId || payload?.ApplicantID;
        if (applicantIdClaim && !isNaN(Number(applicantIdClaim)) && Number(applicantIdClaim) > 0) {
          return Number(applicantIdClaim);
        }
      }
    } catch {}

    try {
      const sessionStr = sessionStorage.getItem('cp_session');
      if (sessionStr) {
        const session = JSON.parse(sessionStr);
        if (session?.applicantId && !isNaN(Number(session.applicantId)) && Number(session.applicantId) > 0) {
          return Number(session.applicantId);
        }
        if (session?.userId && !isNaN(Number(session.userId)) && Number(session.userId) > 0) {
          return Number(session.userId);
        }
      }
    } catch {
      // ignore parse errors
    }

    return this.propertyData?.applicantId ? Number(this.propertyData.applicantId) : 0;
  }

  resetForm(): void {
    this.isSubmitting = false;
    this.isOwnerInfoReadOnly = false;
    this.selectedTransferType = '';
    this.selectedWillOption = '';
    this.propertyForm.reset();
    this.marketCommittees = [];
    this.mandis = [];
    this.plotTypes = [];
    this.plotNumbers = [];
    this.plotSizes = [];
    this.cities = [];
    this.aadhaarDocPath = null;
    this.panDocPath = null;
    this.passportDocPath = null;
    this.addrDocPath = null;
    this.uploadedDocData = {};
    this.uploadingStates = {};

    this.commonDocuments.forEach((doc) => {
      const fileInput = document.getElementById(`${doc.key}File`) as HTMLInputElement | null;
      if (fileInput) {
        fileInput.value = '';
      }
    });

    this.propertyForm.get('deathWillOption')?.clearValidators();
    this.propertyForm.get('deathWillOption')?.updateValueAndValidity({ emitEvent: false });
    this.propertyForm.updateValueAndValidity();
    this.cdr.detectChanges();
  }

  private fileTypeValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const file = control.value as File | null;

      if (!file) {
        return null;
      }

      const allowedExtensions = ['jpeg', 'jpg', 'png', 'pdf'];
      const extension = file.name.split('.').pop()?.toLowerCase();

      return extension && allowedExtensions.includes(extension) ? null : { fileType: true };
    };
  }

  private conditionalDocumentValidator(): ValidatorFn {
    return (group: AbstractControl): ValidationErrors | null => {
      const selectedValue = group.get('transferType')?.value || this.selectedTransferType;
      const transferType = String(selectedValue);
      if (!transferType) {
        return null;
      }

      if (transferType === '2') {
        const willOpt = group.get('deathWillOption')?.value || this.selectedWillOption;
        if (!willOpt) {
          return { willOptionRequired: true };
        }
      }

      const activeTypeDocs = this.documents.filter((document) => document.requiredForTransferType);
      if (!activeTypeDocs || activeTypeDocs.length === 0) {
        return null;
      }

      const hasUploadedTypeDoc = activeTypeDocs.some((document) => {
        return (
          !!group.get(`${document.key}Selected`)?.value &&
          (!!group.get(`${document.key}File`)?.value || !!this.uploadedDocData[document.key])
        );
      });

      return hasUploadedTypeDoc ? null : { documentRequired: true };
    };
  }
}