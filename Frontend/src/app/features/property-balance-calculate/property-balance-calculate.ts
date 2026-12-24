import { CommonModule, registerLocaleData } from '@angular/common';
import localeEnIn from '@angular/common/locales/en-IN';
import { ChangeDetectorRef, Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { Common } from '../../core/service/CommonService/common';
import { MenuService } from '../../core/service/MenuService/menu.service';
import { Propertybidderregn } from '../../core/service/Property-Bidder-RegnService/propertybidderregn';
import { FutureInstallmentDetail, PropertyBalanceResponse } from '../../models/property-balance-calculatation.model';
import { Userservice } from '../../core/service/UserService/userservice';
import { nameWithoutRelationshipPrefix } from '../../core/utils/name.utils';
registerLocaleData(localeEnIn);
import { PdfDownloadReusedComponent } from '../../core/service/DowloadPdfService/pdf-download-reused-component';
import { Subject, takeUntil, finalize } from 'rxjs';

@Component({
  selector: 'app-property-balance-calculate',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './property-balance-calculate.html',
  styleUrl: './property-balance-calculate.scss',
})
export class PropertyBalanceCalculate implements OnInit, OnChanges, OnDestroy {

  @Input() reusedComponent: string | null = null;
  @Input() allotteeCode: string | null = null;

  balanceForm!: FormGroup;
  private readonly destroy$ = new Subject<void>();

  districts: any[] = [];
  marketCommittees: any[] = [];
  propertyTypes: any[] = [];
  mandis: any[] = [];
  plotNumbers: any[] = [];
  plotTypes: any[] = [];
  plotSizes: any[] = [];

  isSearching = false;
  isCalculating = false;

  // Role and user-specific allottee codes
  isUser = false;
  allotteeCodes: any[] = [];
  isLoadingAllotteeCodes = false;
  isDownloadingPlotPdf = false;
  showResults = false;
  balanceData: PropertyBalanceResponse | null = null;
  propertyDetails: any = null;
  private readonly defaultStateId = 1;
  private selectedHeaderId: number = 3;

  constructor(
    private fb: FormBuilder,
    private service: Propertybidderregn,
    private commonService: Common,
    private menuService: MenuService,
    private toastr: ToastrService,
    private userService: Userservice,
    private pdfDownloadService: PdfDownloadReusedComponent,
    private cdr: ChangeDetectorRef) { }

  ngOnInit(): void {
    this.buildForm();
    this.initUserRoleAndAllotteeCodes();
    this.loadMasterData();

    const allotteeCode = this.allotteeCode?.trim();
    if (allotteeCode) {
      this.searchPropertyByAllotteeCode(allotteeCode);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    const allotteeCode = changes['allotteeCode']?.currentValue;
    if (this.balanceForm && typeof allotteeCode === 'string' && allotteeCode.trim()) {
      this.searchPropertyByAllotteeCode(allotteeCode);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private buildForm(): void {
    this.balanceForm = this.fb.group({
      allotteeCode: [''],
      districtId: ['', Validators.required],
      branchId: ['', Validators.required],
      plotTypeId: ['', Validators.required],
      mandiId: ['', Validators.required],
      plotNo: ['', Validators.required],
      plotSize: ['', Validators.required]
    });
  }

  private initUserRoleAndAllotteeCodes(): void {
    this.isUser = this.checkIsUserRole();

    if (this.isUser) {
      this.loadUserAllotteeCodes();
    }

    this.menuService.profile$.subscribe(profile => {
      if (profile) {
        const roles = profile.roles || [];
        const isUserRole = this.hasUserRole(roles);
        if (isUserRole !== this.isUser) {
          this.isUser = isUserRole;
          if (this.isUser && (!this.allotteeCodes || this.allotteeCodes.length === 0)) {
            this.loadUserAllotteeCodes();
          }
          this.cdr.detectChanges();
        }
      }
    });
  }

  private hasUserRole(roles: any): boolean {
    if (!roles) return false;
    const isMatch = (r: any) => {
      const s = String(r || '').trim().toLowerCase();
      return s === 'user' || s === 'citizen' || s === 'applicant';
    };
    if (Array.isArray(roles)) {
      return roles.some(isMatch);
    }
    return isMatch(roles);
  }

  private checkIsUserRole(): boolean {
    // 1. Check JWT token claims
    const token = sessionStorage.getItem('token');
    if (token) {
      try {
        const tokenPayload = JSON.parse(atob(token.split('.')[1]));
        const rawRole = tokenPayload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role']
          || tokenPayload.role
          || tokenPayload.Role
          || tokenPayload.roles
          || tokenPayload.Roles;
        if (this.hasUserRole(rawRole)) {
          return true;
        }
      } catch (e) {
        console.error('Error parsing token for role:', e);
      }
    }

    // 2. Check cp_menus cached profile roles
    const cpMenus = sessionStorage.getItem('cp_menus');
    if (cpMenus) {
      try {
        const parsed = JSON.parse(cpMenus);
        const roles = parsed?.profile?.roles || parsed?.roles;
        if (this.hasUserRole(roles)) {
          return true;
        }
      } catch (e) { }
    }

    // 3. Check direct sessionStorage 'role'
    const storedRole = sessionStorage.getItem('role');
    if (this.hasUserRole(storedRole)) {
      return true;
    }

    // 4. Check cp_session
    const cpSession = sessionStorage.getItem('cp_session');
    if (cpSession) {
      try {
        const session = JSON.parse(cpSession);
        const role = session?.role || session?.userRole;
        if (this.hasUserRole(role)) {
          return true;
        }
      } catch (e) { }
    }

    return false;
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
    } catch (e) { }

    // try {
    //   const token = sessionStorage.getItem('token');
    //   if (token) {
    //     const payload = JSON.parse(atob(token.split('.')[1]));
    //     const tokenUserId = payload?.nameid || payload?.sub || payload?.UserId || payload?.userId || payload?.IdentityUserId || payload?.id;
    //     if (tokenUserId !== undefined && tokenUserId !== null && String(tokenUserId).trim() !== '') {
    //       return String(tokenUserId).trim();
    //     }
    //   }
    // } catch (e) { }

    const regUserId = sessionStorage.getItem('userId');
    if (regUserId && String(regUserId).trim() !== '') {
      return String(regUserId).trim();
    }

    return '';
  }


  loadUserAllotteeCodes(): void {
    const userId = this.getSessionUserId();

    if (!userId) {
      this.allotteeCodes = [];
      this.isLoadingAllotteeCodes = false;
      this.cdr.detectChanges();
      return;
    }

    this.isLoadingAllotteeCodes = true;

    this.userService.GetVerifiedAllotteeCodes(userId).subscribe({
      next: (res: any) => {
        this.isLoadingAllotteeCodes = false;

        this.allotteeCodes = (res?.data ?? []).map((item: any) => ({
          allotteeCode: item.allotteeCode
        }));

        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.isLoadingAllotteeCodes = false;
        this.allotteeCodes = [];

        console.error('Error fetching verified allottee codes:', err);
        this.cdr.detectChanges();
      }
    });
  }


  onAllotteeCodeSelect(event?: any): void {
    const selectedCode = (
      event?.target?.value ??
      this.balanceForm.get('allotteeCode')?.value ??
      ''
    ).toString().trim();

    if (!selectedCode) {
      this.resetPropertyDetails();
      return;
    }

    this.balanceForm.patchValue({ allotteeCode: selectedCode });
    this.searchPropertyByAllotteeCode(selectedCode);
  }

  onAllotteeCodeChange(event?: any): void {
    this.onAllotteeCodeSelect(event);
  }

  private resetPropertyDetails(): void {
    this.showResults = false;
    this.balanceData = null;
    this.propertyDetails = null;
    this.cdr.detectChanges();
  }

  private loadMasterData(): void {
    this.service.getPropertyDistricts().subscribe({
      next: (res: any) => {
        this.districts = res?.data || res || [];
        this.cdr.detectChanges();
      },
      error: (err: any) => console.error('Error loading districts:', err)
    });
  }

  onDistrictChange(): void {
    const districtId = this.balanceForm.get('districtId')?.value;
    this.balanceForm.patchValue({
      branchId: '',
      mandiId: '',
      plotNo: '',
      plotTypeId: '',
      plotSize: ''
    });
    this.marketCommittees = [];
    this.propertyTypes = [];
    this.mandis = [];
    this.plotNumbers = [];
    this.plotTypes = [];
    this.plotSizes = [];

    if (districtId) {
      this.service.getPropertyMandiBranchesByDistrict(districtId).subscribe({
        next: (res: any) => {
          this.marketCommittees = res?.data || res || [];
          this.cdr.detectChanges();
        },
        error: (err: any) => console.error('Error loading market committees:', err)
      });
    }
  }

  onMarketCommitteeChange(): void {
    const branchId = this.balanceForm.get('branchId')?.value;
    this.balanceForm.patchValue({
      mandiId: '',
      plotTypeId: '',
      plotNo: '',
      plotSize: ''
    });
    this.propertyTypes = [];
    this.mandis = [];
    this.plotNumbers = [];
    this.plotTypes = [];
    this.plotSizes = [];

    if (branchId) {
      this.service.getPropertyMandiBranchesByBranchId(branchId).subscribe({
        next: (res: any) => {
          this.mandis = res?.data || res || [];
          this.cdr.detectChanges();
        },
        error: (err: any) => console.error('Error loading mandis:', err)
      });
    }
  }

  onMandiChange(): void {
    const mandiId = this.balanceForm.get('mandiId')?.value;
    this.balanceForm.patchValue({ plotNo: '', plotTypeId: '', plotSize: '' });
    this.plotNumbers = [];
    this.plotTypes = [];
    this.plotSizes = [];

    if (mandiId) {
      this.service.getPropertyPlotTypesAsync(mandiId).subscribe({
        next: (res: any) => {
          this.plotTypes = res?.data || res || [];
          this.cdr.detectChanges();
        },
        error: (err: any) => console.error('Error loading plot types:', err)
      });
    }
  }

  onPlotTypeChange(): void {
    const mandiId = this.balanceForm.get('mandiId')?.value;
    const plotTypeId = this.balanceForm.get('plotTypeId')?.value;

    this.balanceForm.patchValue({ plotNo: '', plotSize: '' });
    this.plotNumbers = [];
    this.plotSizes = [];

    if (mandiId && plotTypeId) {
      this.loadPlotNumbers(mandiId, plotTypeId);
    }
  }

  onPlotNumberChange(preselectedPlotSize?: any): void {
    const mandiId = this.balanceForm.get('mandiId')?.value;
    const plotTypeId = this.balanceForm.get('plotTypeId')?.value;
    const plotNo = this.balanceForm.get('plotNo')?.value;

    this.balanceForm.patchValue({ plotSize: '' });
    this.plotSizes = [];

    if (!mandiId || !plotTypeId || !plotNo) {
      return;
    }

    const sizeRequest = this.isUser
      ? this.userService.GetMandiPlotSizeByPlotNo(mandiId, plotTypeId, plotNo)
      : this.service.GetPlotSizebyPlotNo(mandiId, plotTypeId, plotNo);

    sizeRequest.subscribe({
      next: (res: any) => {
        const data = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
        this.plotSizes = data.map((item: any) => ({
          plotSizeId: item?.plotSizeId ?? item?.PlotSizeId ?? item?.plotSize ?? item?.PlotSize ?? item,
          plotSize: item?.plotSize ?? item?.PlotSize ?? item?.name ?? item
        }));

        if (preselectedPlotSize !== undefined && preselectedPlotSize !== null) {
          const selectedSize = this.plotSizes.find((size: any) =>
            String(size.plotSizeId) === String(preselectedPlotSize) ||
            String(size.plotSize) === String(preselectedPlotSize)
          );
          this.balanceForm.patchValue({
            plotSize: selectedSize?.plotSizeId ?? preselectedPlotSize
          });
        }
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.plotSizes = [];
        console.error('Error loading plot sizes:', err);
        this.cdr.detectChanges();
      }
    });
  }

  get f() {
    return this.balanceForm.controls;
  }

  isInvalid(controlName: string): boolean {
    const control = this.balanceForm.get(controlName);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  onSearch(): void {
    const allotteeCodeControl = this.balanceForm.get('allotteeCode');
    const propertyCode = (allotteeCodeControl?.value || '').toString().trim();

    if (!propertyCode) {
      allotteeCodeControl?.markAsTouched();
      this.toastr.warning(
        this.isUser ? 'Please select an Allottee Code.' : 'Please enter an Allottee Code to search.',
        'Validation'
      );
      return;
    }

    this.searchPropertyByAllotteeCode(propertyCode);
  }

  searchPropertyByAllotteeCode(propertyCode: string): void {
    const code = (propertyCode || '').toString().trim();
    if (!code) {
      return;
    }

    this.isSearching = true;
    this.showResults = false;
    this.balanceData = null;
    this.propertyDetails = null;

    const handleSuccess = (d: any) => {
      this.isSearching = false;
      this.propertyDetails = d;
      this.bindPropertyDetails(d, () => {
        this.balanceData = this.buildBalanceDataFromResponse(d);
        this.showResults = true;
        this.cdr.detectChanges();
      });
      this.toastr.success('Property details loaded successfully.', 'Success');
    };

    const handleNotFound = () => {
      this.isSearching = false;
      this.toastr.warning('No records found related to this Allottee Code', 'Not Found');
      this.cdr.detectChanges();
    };

    const fetchFromRegistration = () => {
      this.service.getPropertyByCode(code).subscribe({
        next: (res: any) => {
          const d = res?.data;
          const hasValidData =
            !!res?.success && !!d && (
              (d.id && d.id > 0) ||
              (d.propertyId && d.propertyId > 0) ||
              !!d.propertyCode ||
              (d.plotNo !== null && d.plotNo !== undefined) ||
              !!d.bidderName
            );

          if (hasValidData) {
            handleSuccess(d);
          } else {
            handleNotFound();
          }
        },
        error: () => {
          handleNotFound();
        }
      });
    };

    this.service.GetPropertyEAuctionDetailsByPropertyCodeAsync(code, true).subscribe({
      next: (res: any) => {
        const d = res?.data;
        const hasValidData =
          !!res?.success && !!d && (
            (d.id && d.id > 0) ||
            (d.propertyId && d.propertyId > 0) ||
            !!d.propertyCode ||
            (d.plotNo !== null && d.plotNo !== undefined) ||
            !!d.bidderName
          );

        if (hasValidData) {
          handleSuccess(d);
        } else {
          fetchFromRegistration();
        }
      },
      error: () => {
        fetchFromRegistration();
      }
    });
  }

  private bindPropertyDetails(d: any, onComplete?: () => void): void {
    const districtId = d.districtId;
    const branchId = d.branchId;
    const plotTypeId = d.plotTypeId;
    const mandiId = d.mandiId;

    if (!districtId) {
      onComplete?.();
      return;
    }

    this.service.getPropertyBranches(districtId).subscribe({
      next: (res: any) => {
        this.marketCommittees = res?.data || res || [];
        if (branchId) {
          this.service.getPropertyMandis(branchId).subscribe({
            next: (mres: any) => {
              this.mandis = mres?.data || mres || [];
              this.patchFormAndLoadDependents(districtId, branchId, plotTypeId, mandiId, d, onComplete);
              this.cdr.detectChanges();
            },
            error: (err: any) => {
              console.error('Error loading mandis:', err);
              onComplete?.();
            }
          });
        } else {
          this.patchFormDistrict(districtId);
          this.cdr.detectChanges();
          onComplete?.();
        }
      },
      error: (err: any) => {
        console.error('Error loading market committees:', err);
        onComplete?.();
      }
    });
  }

  private patchFormDistrict(districtId: any): void {
    this.balanceForm.patchValue({ districtId: districtId ?? '' });
  }

  private patchFormAndLoadDependents(
    districtId: any,
    branchId: any,
    plotTypeId: any,
    mandiId: any,
    d: any,
    onComplete?: () => void
  ): void {
    this.balanceForm.patchValue({
      districtId: districtId ?? '',
      branchId: branchId ?? ''
    });

    if (!mandiId) {
      this.balanceForm.patchValue({
        mandiId: '',
        plotTypeId: '',
        plotNo: '',
        plotSize: ''
      });
      this.plotSizes = [];
      onComplete?.();
      return;
    }

    this.service.getPropertyPlotTypes(mandiId).subscribe({
      next: (res: any) => {
        this.plotTypes = res?.data || res || [];
        this.balanceForm.patchValue({
          mandiId: mandiId ?? '',
          plotTypeId: plotTypeId ?? '',
          plotNo: d.plotNo ?? ''
        });
        this.loadPlotNumbers(mandiId, plotTypeId);
        this.onPlotNumberChange(d.plotSize ?? d.PlotSize ?? d.plotSizeId ?? d.PlotSizeId);
        this.cdr.detectChanges();
        onComplete?.();
      },
      error: (err: any) => {
        console.error('Error loading plot types:', err);
        onComplete?.();
      }
    });
  }

  private loadPlotNumbers(mandiId: any, plotTypeId: any): void {
    this.service.getPlotsByPlotTypesAsync(mandiId, plotTypeId).subscribe({
      next: (res: any) => {
        this.plotNumbers = res?.data || res || [];
        this.cdr.detectChanges();
      },
      error: (err: any) => console.error('Error loading plots:', err)
    });
  }

  onCalculateBalance(): void {
    this.showResults = false;

    if (this.balanceForm.invalid) {
      this.balanceForm.markAllAsTouched();
      return;
    }

    const mandiId = this.balanceForm.get('mandiId')?.value;
    const plotTypeId = this.balanceForm.get('plotTypeId')?.value;
    const plotSizes = this.balanceForm.get('plotSize')?.value;
    const plotNo = this.balanceForm.get('plotNo')?.value;

    if (!mandiId || !plotTypeId || !plotNo || !plotSizes) {
      this.toastr.warning('Please select mandi, plot type, plot number and plot size.', 'Validation');
      return;
    }

    if (!this.isUser) {
      this.balanceForm.patchValue({ allotteeCode: '' });
    }

    this.isCalculating = true;
    this.balanceData = null;
    this.propertyDetails = null;
    this.showResults = false;

    this.service.getPropertyDetailsByMandiPlot(mandiId, plotTypeId, plotNo, plotSizes, true).subscribe({
      next: (res: any) => {
        const d = res?.data ?? res ?? null;
        const apiSuccess = res?.success !== false;
        const hasValidData = !!d && (
          (d.id && d.id > 0) ||
          (d.propertyId && d.propertyId > 0) ||
          !!d.propertyCode ||
          (d.plotNo !== null && d.plotNo !== undefined) ||
          !!d.bidderName ||
          !!d.plotSize
        );

        if (apiSuccess && hasValidData) {
          this.propertyDetails = d;
          this.balanceData = this.buildBalanceDataFromResponse(d);
          this.showResults = true;
          this.toastr.success('Property balance details loaded successfully.', 'Success');
        } else {
          this.balanceData = null;
          this.propertyDetails = null;
          this.showResults = false;
          this.toastr.warning('No data found for the selected mandi, plot type and plot number.', 'Not Found');
        }
        this.isCalculating = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.isCalculating = false;
        this.balanceData = null;
        this.propertyDetails = null;
        this.showResults = false;
        this.cdr.detectChanges();
        console.error('Error fetching property details by mandi plot:', err);
        this.toastr.warning('No data found for the selected mandi, plot type and plot number.', 'Error');
      }
    });
  }

  private formatDate(value: any): string {
    if (!value) return '';
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  private coerceNumber(value: any): number {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  }

  private mapInterestAndPenaltyDetails(property: any): PropertyBalanceResponse['interestAndPenaltyDetails'] {
    const rows = Array.isArray(property?.interestAndPenaltyDetails)
      ? property.interestAndPenaltyDetails
      : Array.isArray(property?.installmentCalculations)
        ? property.installmentCalculations
        : [];

    return rows.map((item: any) => ({
      installmentId: this.coerceNumber(item?.installmentId ?? item?.InstallmentId),
      installmentNo: String(item?.installmentNo ?? item?.InstallmentNo ?? ''),
      dueDate: this.formatDate(item?.dueDate ?? item?.DueDate),
      installmentAmount: this.coerceNumber(item?.installmentAmount ?? item?.InstallmentAmount),
      receiptDate: this.formatDate(item?.receiptDate ?? item?.ReceiptDate),
      receivedAmount: this.coerceNumber(item?.receivedAmount ?? item?.ReceivedAmount),
      delayDays: this.coerceNumber(item?.delayDays ?? item?.DelayDays),
      penaltyRateInPercent: this.coerceNumber(
        item?.penaltyRateInPercent ?? item?.PenaltyRateInPercent
      ),
      penalInterest: this.coerceNumber(item?.penalInterest ?? item?.PenalInterest),
      penaltyAmount: this.coerceNumber(
        item?.penaltyAmount ?? item?.PenaltyAmount ?? item?.penalityAmount ?? item?.PenalityAmount
      ),
      totalPenaltyAmount: this.coerceNumber(
        item?.totalPenaltyAmount ?? item?.TotalPenaltyAmount ??
        item?.totalPenalityAmount ?? item?.TotalPenalityAmount
      ),
      extraAmount: this.coerceNumber(item?.extraAmount ?? item?.ExtraAmount)
    }));
  }
  private mapInstallmentRows(rows: any[]): PropertyBalanceResponse['dueInstallments'] {
    return rows.map((item: any, index: number) => {
      const dueAmount = this.coerceNumber(
        item?.basePrincipal ?? item?.baseAmount ?? item?.dueAmount ?? item?.principalAmount
      );
      const interest = this.coerceNumber(
        item?.interest ?? item?.interestAmount ?? item?.accumulatedInterest
      );

      return {
        installmentNo: item?.installmentNo ?? item?.installmentLabel ?? `Installment ${index + 1}`,
        dueDate: this.formatDate(item?.calculatedDueDate ?? item?.dueDate ?? item?.due_date),
        dueAmount,
        interest,
        totalDueAmount: this.coerceNumber(
          item?.totalEstimatedAmount ?? item?.totalDueAmount ?? item?.totalWithInterest ?? dueAmount + interest
        )
      };
    });
  }

  private mapFutureInstallmentDetails(rows: any[]): FutureInstallmentDetail[] {
    return rows.map((item: any) => ({
      diaryNo: String(item?.diaryNo ?? item?.receiptNo ?? ''),
      diaryDate: this.formatDate(item?.diaryDate ?? item?.receiptDate),
      draftNo: String(item?.draftNo ?? ''),
      draftDate: this.formatDate(item?.draftDate ?? item?.draftRtgsDate),
      paymentMode: String(item?.paymentMode ?? '-'),
      draftBank: String(item?.draftBank ?? item?.draftRtgsBank ?? item?.bank ?? '-'),
      dueAmount: this.coerceNumber(item?.dueAmount ?? item?.draftAmount ?? item?.amount)
    }));
  }

  // private getMandiName(property: any): string {
  //   const responseMandiName = property?.mandiName ?? property?.MandiName;
  //   if (typeof responseMandiName === 'string' && responseMandiName.trim()) {
  //     return responseMandiName;
  //   }

  //   const selectedMandi = this.mandis.find((mandi: any) =>
  //     String(mandi.mandiId ?? mandi.id) === String(property?.mandiId)
  //   );

  //   return selectedMandi?.mandiName ?? selectedMandi?.name ?? '';
  // }

  private buildBalanceDataFromResponse(d: any): PropertyBalanceResponse {
    if (!d) {
      return {
        propertyInfo: {
          allotteeCode: '',
          agencyName: '',
          mandiName: '',
          nameOfAllottee: '',
          fatherOrHusbandName: '',
          plotNo: '',
          address: '',
          sizeOfPlot: '',
          plotType: '',
          allotmentDate: '',
          // allotmentAmount: 0,
          finalBidPrice: 0,
          auctionDate: ''
        },
        penaltyOrderDate: '',
        initialDeposits: [],
        dueInstallments: [],
        installmentReceipts: [],
        futureInstallments: [],
        otherfutureInstallments: [],
        otherAmounts: [],
        interestAndPenaltyDetails: [],
        summary: {
          rebate: 0,
          totalPaymentReceivedTillDate: 0,
          totalBalanceFromSaleOfPlot: 0,
          interestOnLateInstallments: 0,
          penaltyOnLateInstallments: 0,
          totalRecoverableAmount: 0
        }
      };
    }

    const installments: any[] = Array.isArray(d.installments) ? d.installments : [];
    const sorted = [...installments].sort((a, b) =>
      new Date(a.receiptDate).getTime() - new Date(b.receiptDate).getTime()
    );

    const scheduleRows: any[] = Array.isArray(d.installmentSchedules)
      ? d.installmentSchedules
      : Array.isArray(d.installments)
        ? d.installments.filter((item: any) =>
          item && (
            item.installmentNo !== undefined ||
            item.installmentLabel !== undefined ||
            item.calculatedDueDate !== undefined ||
            item.dueDate !== undefined ||
            item.basePrincipal !== undefined ||
            item.dueAmount !== undefined ||
            item.interest !== undefined ||
            item.totalEstimatedAmount !== undefined ||
            item.totalDueAmount !== undefined
          )
        )
        : [];

    const dueInstallments = this.mapInstallmentRows(scheduleRows);
    const futureInstallments = this.mapInstallmentRows(
      Array.isArray(d.futureInstallments) ? d.futureInstallments : []
    );
    const otherfutureInstallments = this.mapFutureInstallmentDetails(
      Array.isArray(d.otherfutureInstallments) ? d.otherfutureInstallments : []
    );

    const plotTypeObj = this.plotTypes.find((t: any) =>
      String(t.plotTypeId ?? t.id) === String(d.plotTypeId)
    );
    const plotTypeName = plotTypeObj
      ? (plotTypeObj.plotType ?? plotTypeObj.plotTypeName ?? plotTypeObj.name ?? '')
      : (d.plotType ?? d.plotTypeName ?? '');

    // Filter by amountTypeId: 1 = Initial 25% deposit, others = Installment receipts
    const initialDepositItems = sorted.filter((item: any) => Number(item.amountTypeId) === 1);
    const initialDeposits: any[] = initialDepositItems.map((item: any) => ({
      receiptNo: item.receiptNo ?? '',
      receiptDate: this.formatDate(item.receiptDate),
      draftChequeRtgsNo: item.draftNo ?? '',
      draftChequeRtgsDate: this.formatDate(item.draftDate),
      paymentMode: item.paymentMode ?? '-',
      bank: item.draftBank ?? '-',
      amount: Number(item.draftAmount) || 0
    }));

    const installmentReceiptItems = sorted.filter((item: any) => Number(item.amountTypeId) !== 1);
    const installmentReceipts = installmentReceiptItems.map((r: any) => ({
      receiptNo: r.receiptNo ?? '',
      receiptDate: this.formatDate(r.receiptDate),
      draftNo: r.draftNo ?? '',
      draftRtgsDate: this.formatDate(r.draftDate),
      paymentMode: r.paymentMode ?? '-',
      draftRtgsBank: r.draftBank ?? '-',
      draftAmount: Number(r.draftAmount) || 0
    }));

    const totalReceived = sorted.reduce(
      (sum, r) => sum + (Number(r.draftAmount) || 0),
      0
    );
    const finalBidPrice = Number(d.finalBidPrice) || 0;
    const totalBalance = Math.max(finalBidPrice - totalReceived, 0);
    const interestAndPenaltyDetails = this.mapInterestAndPenaltyDetails(d);
    const penalInterest = this.getTotal(interestAndPenaltyDetails, 'penalInterest');
    const totalPenaltyAmount = this.getTotal(interestAndPenaltyDetails, 'totalPenaltyAmount');
    const totalDueAmount = this.getTotal(dueInstallments, 'totalDueAmount') +
      this.getTotal(futureInstallments, 'totalDueAmount');

    return {
      propertyInfo: {
        allotteeCode: d.propertyCode ?? '',
        agencyName: 'Mandi Board',
        mandiName: d.mandiName ?? '',
        // mandiName: this.getMandiName(d),
        nameOfAllottee: d.bidderName ?? '',
        fatherOrHusbandName: nameWithoutRelationshipPrefix(
          d.fatherOrHusbandName ?? d.alloteeFatherName
        ),
        plotNo: d.plotNo != null ? String(d.plotNo) : '',
        address: d.address ?? '',
        sizeOfPlot: d.plotSize ?? '',
        plotType: plotTypeName,
        allotmentDate: this.formatDate(d.allotmentDate),
        // allotmentAmount: Number(d.allotmentAmount) || 0,
        finalBidPrice: Number(d.finalBidPrice) || 0,
        auctionDate: this.formatDate(d.auctionDate)
      },
      penaltyOrderDate: this.formatDate(d.penaltyOrderDate ?? d.PenaltyOrderDate),
      calculationSummaryResponses: d.calculationSummaryResponses
        ? {
          amountReceived25Percnt: this.coerceNumber(d.calculationSummaryResponses.amountReceived25Percnt),
          totalInstallmentDueAmount: this.coerceNumber(d.calculationSummaryResponses.totalInstallmentDueAmount),
          totalReceivedAmountwithout25Percent: this.coerceNumber(
            d.calculationSummaryResponses.totalReceivedAmountwithout25Percent
          ),
          totalcalculatePenalInterest: this.coerceNumber(d.calculationSummaryResponses.totalcalculatePenalInterest),
          totalPenalityAmount: this.coerceNumber(d.calculationSummaryResponses.totalPenalityAmount),
          totalPendingAmountInstallmentandPenality: this.coerceNumber(
            d.calculationSummaryResponses.totalPendingAmountInstallmentandPenality
          ),
          totalPendingAmountwithPenalInterest: this.coerceNumber(
            d.calculationSummaryResponses.totalPendingAmountwithPenalInterest
          )
        }
        : undefined,
      initialDeposits,
      dueInstallments,
      installmentReceipts,
      futureInstallments,
      otherfutureInstallments,
      otherAmounts: Array.isArray(d.otherAmounts) ? d.otherAmounts : [],
      interestAndPenaltyDetails,
      summary: {
        rebate: 0,
        totalPaymentReceivedTillDate: totalReceived,
        totalBalanceFromSaleOfPlot: totalBalance,
        interestOnLateInstallments: penalInterest,
        penaltyOnLateInstallments: totalPenaltyAmount,
        totalRecoverableAmount: totalDueAmount + totalPenaltyAmount
      }
    };
  }

  downloadPdf(): void {
    this.isDownloadingPlotPdf = true;
    const propertyCode = String(
      this.propertyDetails?.propertyCode ??
      this.propertyDetails?.PropertyCode ??
      this.balanceData?.propertyInfo?.allotteeCode ??
      ''
    ).trim();

    if (!this.isUser && !propertyCode) {
      this.isDownloadingPlotPdf = false;
      this.toastr.error('Property code is unavailable. The PDF cannot be downloaded.', 'Download Failed');
      return;
    }

    const downloadRequest = this.isUser
      ? this.pdfDownloadService.downloadPlotDetailsPdf(
        Number(this.balanceForm.get('mandiId')?.value),
        Number(this.balanceForm.get('plotTypeId')?.value),
        String(this.balanceForm.get('plotNo')?.value ?? ''),
        String(this.balanceForm.get('plotSize')?.value ?? ''),
        true,
        this.selectedHeaderId
      )
      : this.pdfDownloadService.downloadPropertyDetailsPdf(propertyCode, true);

    downloadRequest
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.isDownloadingPlotPdf = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        error: (err: any) => {
          console.error('Error downloading property PDF:', err);
          alert('Failed to download the property PDF. Please try again.');
        },
      });
  }

  // Sums a numeric field across a list of row objects for table footer totals.
  getTotal(rows: Array<Record<string, any>> | null | undefined, field: string): number {
    const safeRows = rows ?? [];
    return safeRows.reduce((sum, row) => sum + (Number(row?.[field]) || 0), 0);
  }

  getRateOfInterest(): number {
    const propertyDate =
      this.balanceData?.propertyInfo?.allotmentDate ||
      this.balanceData?.propertyInfo?.auctionDate ||
      '';

    if (!propertyDate) {
      return 0;
    }

    // Date format: DD-MM-YYYY
    const dateParts = propertyDate.split('-');

    if (dateParts.length !== 3) {
      return 0;
    }

    const year = Number(dateParts[2]);

    if (isNaN(year)) {
      return 0;
    }

    return (year <= 1992) ? 6 : 12;
  }

  // Total Pending Installments = Due Installments Total Due Amount − Installments Amount Received total
  // getTotalPendingAmount(): number {
  //   if (!this.balanceData) {
  //     return 0;
  //   }
  //   const dueInstallmentsTotalDue = this.getTotal(this.balanceData.dueInstallments, 'totalDueAmount');
  //   const installmentReceivedTotal = this.getTotal(this.balanceData.installmentReceipts, 'draftAmount');
  //   const totalPenalityAmount = this.getTotal(this.balanceData.interestAndPenaltyDetails, 'penaltyAmount');
  //   return (dueInstallmentsTotalDue + totalPenalityAmount) - installmentReceivedTotal;
  // }

  // Total due amount fields shows only when the  getTotalPendingInstallmentsAmount() returns value greter then zero 

  // getTotalDueAmount(): number {
  //   if (!this.balanceData) {
  //     return 0;
  //   }
  //   return this.getTotalPendingAmount() + this.getTotal(this.balanceData.interestAndPenaltyDetails, 'penalInterest');
  // }
}