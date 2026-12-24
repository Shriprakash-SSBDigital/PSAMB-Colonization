import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { FileService } from '../../../core/service/FileService/file-service';
import { ToastService } from '../../../core/service/ToasterService/toastservice';

export type CitizenServiceFormMode =
  | 'saleDeed'
  | 'permissionToSell'
  | 'familySettlement'
  | 'withoutWill'
  | 'deathCaseWill'
  | 'withoutCd'
  | 'noDues'
  | 'loanMortgage'
  | 'lienRemoval'
  | 'none';

export interface DueInstallmentRow {
  installmentNo: string;
  dueDate: string;
  dueAmount: number;
  interest: number;
  totalDueAmount: number;
}

export interface ReceivedInstallmentRow {
  paymentType: string;
  receiptNo: string;
  receiptDate: string;
  draftNo: string;
  draftRtgsDate: string;
  paymentMode: string;
  bank: string;
  draftAmount: number;
}

export interface TransferorOption {
  id: string;
  name: string;
  fatherOrHusbandName: string;
  address: string;
  mobileNo: string;
  email: string;
  state: string;
  district: string;
  city: string;
  share: string;
  bidPrice?: string;
  paidAmount?: string;
  dueAmount?: string;
}

@Component({
  selector: 'app-citizen-service-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './citizen-service-form.html',
  styleUrl: './citizen-service-form.scss',
})
export class CitizenServiceForm implements OnChanges {
  @Input() header = '';
  @Input() serviceId = 0;
  @Input() allotteeCode = '';
  @Input() sessionId = '';

  activeMode: CitizenServiceFormMode = 'none';
  serviceForm: FormGroup;
  transferorOptions: TransferorOption[] = [];
  addedTransferors: any[] = [];

  // Installments tables (No Dues Registration)
  dueInstallments: DueInstallmentRow[] = [];
  receivedInstallments: ReceivedInstallmentRow[] = [];

  loanTypeOptions: string[] = ['Home Loan', 'Business Loan', 'Term Loan', 'Overdraft / CC Limit', 'Other'];
  registeredWillOptions: string[] = ['Registered Will', 'UnRegistered Will'];

  affidavitFile: File | null = null;
  aadhaarFile: File | null = null;
  uploadingAffidavit = false;
  uploadingAadhaar = false;

  constructor(
    private readonly fb: FormBuilder,
    private readonly fileService: FileService,
    private readonly toastService: ToastService
  ) {
    this.serviceForm = this.fb.group({
      transferorName: ['', Validators.required],
      fatherOrHusbandName: [{ value: '', disabled: true }],
      address: [{ value: '', disabled: true }],
      mobileNo: [{ value: '', disabled: true }],
      email: [{ value: '', disabled: true }],
      state: [{ value: '', disabled: true }],
      district: [{ value: '', disabled: true }],
      city: [{ value: '', disabled: true }],
      share: [{ value: '', disabled: true }],

      // Sale Deed
      saleDeedVasikaNo: [''],

      // Permission to Sell & Without CD
      shareTransferToTransferee: [''],
      documentProofNumber: [''],

      // Deceased / Without Will / Registered & UnRegistered Will
      registeredType: [''],
      dateOfDeath: [''],
      numberOfBeneficiaries: [''],

      // Without CD
      bidPrice: [{ value: '', disabled: true }],
      paidAmount: [{ value: '', disabled: true }],
      dueAmount: [{ value: '', disabled: true }],

      // Loan/Mortgage & Lien Removal
      loanType: [''],
      bankName: [''],
      bankAddress: [''],
      loanAmount: [''],
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['header'] || changes['serviceId']) {
      this.activeMode = this.resolveFormMode(this.header, this.serviceId);
      this.applyModeValidators();
    }
  }

  get cardTitle(): string {
    switch (this.activeMode) {
      case 'permissionToSell':
        return 'Seller Detail';
      case 'withoutWill':
      case 'deathCaseWill':
        return 'Deceased Detail';
      case 'noDues':
        return 'Installments';
      case 'loanMortgage':
        return 'Loan/Mortgage Service Data';
      case 'lienRemoval':
        return 'Lien Removal/Release Mortgage Service Data';
      default:
        return 'Transferor Detail';
    }
  }

  get isDeceasedMode(): boolean {
    return this.activeMode === 'withoutWill' || this.activeMode === 'deathCaseWill';
  }

  get personLabel(): string {
    return this.isDeceasedMode ? 'Name of Deceased' : 'Name of Transferor';
  }

  get personPlaceholder(): string {
    return this.isDeceasedMode
      ? 'Select Deceased Name'
      : 'Select Transferor Name';
  }

  get shareLabel(): string {
    return this.activeMode === 'permissionToSell' || this.activeMode === 'withoutCd'
      ? 'Share of Transferor'
      : 'Share';
  }

  get totalDueAmountSum(): number {
    return this.dueInstallments.reduce((sum, r) => sum + (Number(r.dueAmount) || 0), 0);
  }

  get totalDueInterestSum(): number {
    return this.dueInstallments.reduce((sum, r) => sum + (Number(r.interest) || 0), 0);
  }

  get totalDueGrandSum(): number {
    return this.dueInstallments.reduce((sum, r) => sum + (Number(r.totalDueAmount) || 0), 0);
  }

  get totalReceivedAmountSum(): number {
    return this.receivedInstallments.reduce((sum, r) => sum + (Number(r.draftAmount) || 0), 0);
  }

  onTransferorChange(): void {
    const selectedId = this.serviceForm.get('transferorName')?.value;
    const match = this.transferorOptions.find((item) => item.id === selectedId);
    if (!match) {
      return;
    }

    this.serviceForm.patchValue({
      fatherOrHusbandName: match.fatherOrHusbandName,
      address: match.address,
      mobileNo: match.mobileNo,
      email: match.email,
      state: match.state,
      district: match.district,
      city: match.city,
      share: match.share,
      bidPrice: match.bidPrice ?? '',
      paidAmount: match.paidAmount ?? '',
      dueAmount: match.dueAmount ?? '',
    });
  }

  onSellerFileSelected(event: Event, type: 'affidavit' | 'aadhaar'): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (!file) {
      return;
    }

    if (type === 'affidavit') {
      this.affidavitFile = file;
    } else {
      this.aadhaarFile = file;
    }

    if (!this.sessionId) {
      return;
    }

    const setLoading = (state: boolean) => {
      if (type === 'affidavit') {
        this.uploadingAffidavit = state;
      } else {
        this.uploadingAadhaar = state;
      }
    };

    setLoading(true);
    this.fileService
      .UploadFile({
        file,
        documentCategoryId: type === 'aadhaar' ? 2 : 4,
        documentTypeId: type === 'aadhaar' ? 1 : 9,
        documentNumber: this.serviceForm.get('documentProofNumber')?.value || this.allotteeCode || '',
        sessionId: this.sessionId,
      })
      .subscribe({
        next: (res) => {
          setLoading(false);
          if (res?.success) {
            this.toastService.success(
              `${type === 'affidavit' ? 'Affidavit' : 'Aadhaar Card'} uploaded successfully.`
            );
          }
        },
        error: (err) => {
          setLoading(false);
          this.toastService.showHttpError(err, 'Failed to upload file.');
        },
      });
  }

  addTransferor(): void {
    const raw = this.serviceForm.getRawValue();
    if (!raw.transferorName) {
      this.serviceForm.get('transferorName')?.markAsTouched();
      this.toastService.warning('Please select a transferor before adding.');
      return;
    }

    this.addedTransferors.push({
      transferorName: raw.transferorName,
      fatherOrHusbandName: raw.fatherOrHusbandName,
      share: raw.share,
      shareTransferToTransferee: raw.shareTransferToTransferee,
      documentProofNumber: raw.documentProofNumber,
      affidavitFileName: this.affidavitFile?.name ?? '',
      aadhaarFileName: this.aadhaarFile?.name ?? '',
    });

    this.serviceForm.patchValue({
      transferorName: '',
      shareTransferToTransferee: '',
      documentProofNumber: '',
    });
    this.affidavitFile = null;
    this.aadhaarFile = null;
    this.toastService.success('Transferor added.');
  }

  removeAddedTransferor(index: number): void {
    this.addedTransferors.splice(index, 1);
  }

  downloadAffidavitAttachment(): void {
    this.toastService.info('Sample attachment will be available soon.');
  }

  validateAndGetData(): { valid: boolean; data: any } {
    if (this.activeMode === 'none' || this.activeMode === 'noDues') {
      return {
        valid: true,
        data: {
          mode: this.activeMode,
          dueInstallments: this.dueInstallments,
          receivedInstallments: this.receivedInstallments,
        },
      };
    }

    this.serviceForm.markAllAsTouched();
    return {
      valid: this.serviceForm.valid,
      data: {
        mode: this.activeMode,
        ...this.serviceForm.getRawValue(),
        addedTransferors: this.addedTransferors,
      },
    };
  }

  private resolveFormMode(header: string, serviceId: number): CitizenServiceFormMode {
    const normalized = (header || '').trim().toLowerCase();

    if (normalized.includes('no due')) {
      return 'noDues';
    }
    if (normalized.includes('lien') || normalized.includes('release from mortgage')) {
      return 'lienRemoval';
    }
    if (normalized.includes('loan') || normalized.includes('mortgage')) {
      return 'loanMortgage';
    }
    if (normalized.includes('sale deed')) {
      return 'saleDeed';
    }
    if (normalized.includes('permission to sell')) {
      return 'permissionToSell';
    }
    if (normalized.includes('family settlement')) {
      return 'familySettlement';
    }
    if (normalized.includes('without will') || normalized.includes('succession')) {
      return 'withoutWill';
    }
    if (
      normalized.includes('registered will') ||
      normalized.includes('unregistered will') ||
      normalized.includes('death case')
    ) {
      return 'deathCaseWill';
    }
    if (
      normalized.includes('before conveyance deed') ||
      normalized.includes('without cd')
    ) {
      return 'withoutCd';
    }

    switch (Number(serviceId)) {
      case 2:
        return 'permissionToSell';
      case 3:
        return 'noDues';
      case 4:
        return 'loanMortgage';
      case 5:
        return 'lienRemoval';
      case 6:
        return 'saleDeed';
      case 7:
        return 'familySettlement';
      case 8:
        return 'withoutCd';
      case 9:
      case 10:
        return 'deathCaseWill';
      case 11:
        return 'withoutWill';
      default:
        return 'none';
    }
  }

  private applyModeValidators(): void {
    const optionalKeys = [
      'transferorName',
      'saleDeedVasikaNo',
      'shareTransferToTransferee',
      'documentProofNumber',
      'registeredType',
      'dateOfDeath',
      'numberOfBeneficiaries',
      'loanType',
      'bankName',
      'bankAddress',
      'loanAmount',
    ];

    optionalKeys.forEach((key) => {
      const ctrl = this.serviceForm.get(key);
      ctrl?.clearValidators();
      ctrl?.updateValueAndValidity({ emitEvent: false });
    });

    if (
      this.activeMode === 'saleDeed' ||
      this.activeMode === 'permissionToSell' ||
      this.activeMode === 'familySettlement' ||
      this.activeMode === 'withoutWill' ||
      this.activeMode === 'deathCaseWill' ||
      this.activeMode === 'withoutCd'
    ) {
      this.serviceForm.get('transferorName')?.setValidators([Validators.required]);
    }

    if (this.activeMode === 'saleDeed') {
      this.serviceForm.get('saleDeedVasikaNo')?.setValidators([Validators.required]);
    } else if (this.activeMode === 'permissionToSell') {
      this.serviceForm.get('shareTransferToTransferee')?.setValidators([Validators.required]);
      this.serviceForm.get('documentProofNumber')?.setValidators([Validators.required]);
    } else if (this.activeMode === 'withoutWill') {
      this.serviceForm.get('dateOfDeath')?.setValidators([Validators.required]);
      this.serviceForm.get('numberOfBeneficiaries')?.setValidators([Validators.required]);
    } else if (this.activeMode === 'deathCaseWill') {
      this.serviceForm.get('registeredType')?.setValidators([Validators.required]);
      this.serviceForm.get('dateOfDeath')?.setValidators([Validators.required]);
      this.serviceForm.get('numberOfBeneficiaries')?.setValidators([Validators.required]);
    } else if (this.activeMode === 'withoutCd') {
      this.serviceForm
        .get('shareTransferToTransferee')
        ?.setValidators([Validators.required, Validators.maxLength(5)]);
    } else if (this.activeMode === 'loanMortgage') {
      this.serviceForm.get('loanType')?.setValidators([Validators.required]);
      this.serviceForm.get('bankName')?.setValidators([Validators.required]);
      this.serviceForm.get('bankAddress')?.setValidators([Validators.required]);
      this.serviceForm.get('loanAmount')?.setValidators([Validators.required]);
    } else if (this.activeMode === 'lienRemoval') {
      this.serviceForm.get('loanType')?.setValidators([Validators.required]);
      this.serviceForm.get('bankName')?.setValidators([Validators.required]);
      this.serviceForm.get('loanAmount')?.setValidators([Validators.required]);
    }

    if (this.activeMode === 'deathCaseWill') {
      const normalized = (this.header || '').toLowerCase();
      if (normalized.includes('unregistered')) {
        this.serviceForm.patchValue({ registeredType: 'UnRegistered Will' }, { emitEvent: false });
      } else if (normalized.includes('registered')) {
        this.serviceForm.patchValue({ registeredType: 'Registered Will' }, { emitEvent: false });
      }
    }

    optionalKeys.forEach((key) => {
      this.serviceForm.get(key)?.updateValueAndValidity({ emitEvent: false });
    });
  }
}
