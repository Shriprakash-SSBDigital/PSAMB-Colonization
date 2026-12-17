import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ChangeDetectorRef, Component, NgZone } from '@angular/core';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Propertybidderregn } from '../../core/service/Property-Bidder-RegnService/propertybidderregn';
import { CommonModule } from '@angular/common';
import {PropertyBalanceCalculate} from '../../features/property-balance-calculate/property-balance-calculate';

interface MandiwiseBalance {
  allotteeCode: string;
  allotteeName: string;
  allotmentAmount: number | null;
  totalDuePending: number;
  penality: number;
  penalInterest: number;
  allotmentDate: string;
  balance?: number;
}

@Component({
  selector: 'app-mandiwise-plot-balance',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatPaginatorModule, PropertyBalanceCalculate],
  templateUrl: './mandiwise-plot-balance.html',
  styleUrl: './mandiwise-plot-balance.scss',
})
export class MandiwisePlotBalance {
  private allMandiwiseBalanceList: MandiwiseBalance[] = [];

  filterForm!: FormGroup;

  districts: any[] = [];
  marketCommittees: any[] = [];
  mandis: any[] = [];
  isSubmitted: boolean = false;
  isLoading = false;
  errorMessage = '';
  totalRecords = 0;
  pageIndex = 0;
  pageSize = 10;
  MandiName: string = '';
  MandiTotalBalance: number = 0;

  mandiwiseBalanceList: MandiwiseBalance[] = [];
  selectedAllotteeCode: string | null = null;
  isPlotDetailModalOpen = false;


  constructor(
    private fb: FormBuilder,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    private service: Propertybidderregn
  ) {}

  private buildForm(): void {
    this.filterForm = this.fb.group({
      districtId: ['', Validators.required],
      branchId: ['', Validators.required],
      mandiId: ['', Validators.required],
    });
  }

   ngOnInit(): void {
    this.buildForm();
    this.loadMasterData();
  }

  loadMasterData(): void {
    this.service.getPropertyDistricts().subscribe({
      next: (res: any) => {
        this.updateView(() => {
        this.districts = res?.data || res || [];
        });
      },
      error: (err: any) => {
        console.error('Error loading districts:', err);
        this.updateView(() => {
          this.districts = [];
        });
      }
    });
  }
  onCalculateBalance(): void {
    this.errorMessage = '';
    this.filterForm.markAllAsTouched();
    if (this.filterForm.invalid) {
      return;
    }

    const districtId = Number(this.filterForm.get('districtId')?.value);
    const branchId = Number(this.filterForm.get('branchId')?.value);
    const mandiId = Number(this.filterForm.get('mandiId')?.value);
    if (
      !Number.isInteger(districtId) || districtId <= 0 ||
      !Number.isInteger(branchId) || branchId <= 0 ||
      !Number.isInteger(mandiId) || mandiId <= 0
    ) {
      this.errorMessage = 'Select a valid district, market committee, and mandi.';
      return;
    }

    const selectedMandi = this.mandis.find(
      mandi => String(mandi.mandiId ?? mandi.id) === String(mandiId)
    );
    this.MandiName = selectedMandi?.mandiName ?? selectedMandi?.MandiName ?? selectedMandi?.name ?? '';
    this.isSubmitted = true;
    this.pageIndex = 0;
    this.totalRecords = 0;
    this.allMandiwiseBalanceList = [];
    this.mandiwiseBalanceList = [];
    this.loadBalanceData(districtId, branchId, mandiId);
  }

  private loadBalanceData(districtId: number, branchId: number, mandiId: number): void {
    this.updateView(() => {
    this.isLoading = true;
    this.errorMessage = '';
      this.MandiTotalBalance = 0;
    });

    this.service.GetMandiwisePlotBalance(districtId, branchId, mandiId).subscribe({
      next: (res: any) => {
      this.updateView(() => {
        const responseData = res?.data ?? res?.Data ?? res;
        this.MandiTotalBalance = Number(
          responseData?.grandTotalPendingAmountwithPenalInterest ??
          responseData?.GrandTotalPendingAmountwithPenalInterest ??
          0
        );
        const rows = Array.isArray(responseData)
          ? responseData
          : Array.isArray(responseData?.properties)
            ? responseData.properties
            : Array.isArray(responseData?.Properties)
              ? responseData.Properties
          : Array.isArray(responseData?.data)
            ? responseData.data
            : Array.isArray(responseData?.Data)
              ? responseData.Data
              : [];
        this.allMandiwiseBalanceList = rows.map((item: any) => this.mapBalanceRow(item));
        this.totalRecords = this.allMandiwiseBalanceList.length;
        this.updateDisplayedPage();

        this.isLoading = false;
        });
      },
      error: (err: any) => {
        console.error('Error loading mandiwise plot balance:', err);
        this.updateView(() => {
        this.allMandiwiseBalanceList = [];
        this.mandiwiseBalanceList = [];
        this.totalRecords = 0;
        this.errorMessage = err?.error?.message ?? err?.error?.Message ?? 'Unable to load plot balance data.';
        this.isLoading = false;
        });
      },
    });
  }

  private mapBalanceRow(item: any): MandiwiseBalance {
    const summary = item?.calculationSummaryResponses ?? item?.CalculationSummaryResponses ?? {};
    const allotmentAmount = item?.allotmentAmount ?? item?.AllotmentAmount;

    return {
      allotteeCode: String(item?.allotteeCode ?? item?.AllotteeCode ?? item?.propertyCode ?? item?.PropertyCode ?? ''),
      allotteeName: String(item?.allotteeName ?? item?.AllotteeName ?? item?.bidderName ?? item?.BidderName ?? ''),
      allotmentAmount: allotmentAmount == null ? null : Number(allotmentAmount),
      totalDuePending: Number(
        item?.totalDuePending ??
        item?.TotalDuePending ??
        summary?.totalPendingAmountInstallmentandPenality ??
        summary?.TotalPendingAmountInstallmentandPenality ??
        0
      ),
      penality: Number(item?.penality ?? item?.Penality ?? summary?.totalPenalityAmount ?? summary?.TotalPenalityAmount ?? 0),
      penalInterest: Number(
        item?.penalInterest ??
        item?.PenalInterest ??
        summary?.totalcalculatePenalInterest ??
        summary?.TotalcalculatePenalInterest ??
        0
      ),
      allotmentDate: item?.allotmentDate ?? item?.AllotmentDate ?? '',
      balance: Number(
        item?.balance ??
        item?.Balance ??
        summary?.totalPendingAmountwithPenalInterest ??
        summary?.TotalPendingAmountwithPenalInterest ??
        0
      ),
    };
  }

  private updateDisplayedPage(): void {
    const startIndex = this.pageIndex * this.pageSize;
    this.mandiwiseBalanceList = this.allMandiwiseBalanceList.slice(startIndex, startIndex + this.pageSize);
  }

  onPageChange(event: PageEvent): void {
    if (this.isLoading) {
      return;
    }

    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.updateDisplayedPage();
  }

   onDistrictChange(): void {
    const districtId = this.filterForm.get('districtId')?.value;
    this.filterForm.patchValue({
      branchId: '',
      mandiId: '',
    });
    this.marketCommittees = [];
    this.mandis = [];

    if (districtId) {
      this.service.getPropertyMandiBranchesByDistrict(districtId).subscribe({
        next: (res: any) => {
          this.updateView(() => {
            this.marketCommittees = res?.data || res || [];
          });
        },
        error: (err: any) => {
          console.error('Error loading market committees:', err);
          this.updateView(() => {
            this.marketCommittees = [];
          });
        }
      });
    }
  }

   onMarketCommitteeChange(): void {
    const branchId = this.filterForm.get('branchId')?.value;
    this.filterForm.patchValue({
      mandiId: '',
    });
    this.mandis = [];
    if (branchId) {
      this.service.getPropertyMandiBranchesByBranchId(branchId).subscribe({
        next: (res: any) => {
          this.updateView(() => {
            this.mandis = res?.data || res || [];
          });
        },
        error: (err: any) => {
          console.error('Error loading mandis:', err);
          this.updateView(() => {
            this.mandis = [];
          });
        }
      });
    }
  }

    onMandiChange(): void {
    const mandiId = this.filterForm.get('mandiId')?.value;
    this.filterForm.patchValue({ plotNo: '', plotTypeId: '', plotSize: '' });

    if (mandiId) {
      this.service.getPropertyPlotTypesAsync(mandiId).subscribe({
        next: (res: any) => {
          this.cdr.detectChanges();
        },
        error: (err: any) => console.error('Error loading plot types:', err)
      });
    }
  }

   isInvalid(controlName: string): boolean {
    const control = this.filterForm.get(controlName);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  private updateView(update: () => void): void {
    this.ngZone.run(() => {
      update();
      this.cdr.detectChanges();
    });
  }

  viewAllotteeDetails(allottee: MandiwiseBalance): void {
    this.selectedAllotteeCode = allottee.allotteeCode;
    this.isPlotDetailModalOpen = true;
}

  generateNDC(allottee: MandiwiseBalance): void {
  console.log('Generate NDC for:', allottee.allotteeCode);
}

 onModalClose(): void {
    this.selectedAllotteeCode = null;
    this.isPlotDetailModalOpen = false;
}
}
