import { Component, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subject, takeUntil, finalize } from 'rxjs';
import { ReportService } from '../../core/service/ReportService/report.service';
import { Propertybidderregn } from '../../core/service/Property-Bidder-RegnService/propertybidderregn';
import { PdfDownloadReusedComponent } from '../../core/service/DowloadPdfService/pdf-download-reused-component';
import { PropertyBalanceResponse } from '../../models/property-balance-calculatation.model';
import { nameWithoutRelationshipPrefix } from '../../core/utils/name.utils';
import { PlotDetailsModal } from '../plot-details-modal/plot-details-modal';

export interface PlotSummaryRow {
  plotType: string;
  plotTypeId: number;
  plotSize: string;
  totalPlots: number;
  totalSoldPlots: number;
  totalUnsoldPlots: number;
  allPlots: string;
  soldPlots: string;
  unsoldPlots: string;
}

export interface MandiOption {
  mandiId: number;
  mandiName: string;
  districtId?: number;
  value: number | string;
  label: string;
}

@Component({
  selector: 'app-plot-wise-consolidate-details',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatPaginatorModule, MatTooltipModule, PlotDetailsModal],
  templateUrl: './plot-wise-consolidate-details.html',
  styleUrl: './plot-wise-consolidate-details.scss',
})
export class PlotWiseConsolidateDetails implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();

  mandiOptions: MandiOption[] = [];

  allRows: PlotSummaryRow[] = [];
  pagedRows: PlotSummaryRow[] = [];
  totalRecords = 0;
  totalMandiPlots = 0;
  totalMandiSoldPlots = 0;
  totalMandiUnsoldPlots = 0;

  loading = false;
  isLoadingMandis = false;
  isExportingExcel = false;
  isExportingPdf = false;
  searched = false;
  errorMessage = '';
  pageIndex = 0;
  pageSize = 10;
  selectedMandiId: number | null = null;
  selectedPlotNo: string = '';
  private selectedPlotMandiId: number | null = null;
  private selectedPlotTypeId: number | null = null;
  private selectedPlotSize = '';
  private selectedHeaderId: number = 1;
  isDownloadingPlotPdf = false;
  plotDetail: any = null;
  headerTitle: string = 'Plot Wise Consolidate Details';
  balanceData: PropertyBalanceResponse | null = null;
  plotDetailLoading = false;
  plotDetailError = '';
  filterForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private reportService: ReportService,
    private service: Propertybidderregn,
    private pdfDownloadService: PdfDownloadReusedComponent,
    private cdr: ChangeDetectorRef
  ) {
    this.filterForm = this.fb.group({
      mandi: ['', Validators.required],
    });
  }

  ngOnInit(): void {
    this.loadMandis();

    this.filterForm
      .get('mandi')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((mandi: string | number) => {
        if (mandi) {
          const found = this.mandiOptions.find((m) => m.value == mandi || m.mandiId == mandi);
          this.selectedMandiId = found?.mandiId ?? Number(mandi);
          this.fetchMandiSummary(mandi);
        } else {
          this.selectedMandiId = null;
          this.resetResults();
        }
      });
  }

  closePreviewModal(): void {
    this.balanceData = null;
    this.plotDetail = null;
    this.plotDetailError = '';
    this.selectedPlotNo = '';
    this.selectedPlotMandiId = null;
    this.selectedPlotTypeId = null;
    this.selectedPlotSize = '';
  }

  openPlotModal(plotNo: string, row: PlotSummaryRow): void {
    this.selectedPlotNo = plotNo;
    this.balanceData = null;
    this.plotDetail = null;
    this.plotDetailError = '';
    this.plotDetailLoading = true;
    this.cdr.detectChanges();

    const mandiId = this.selectedMandiId;
    const plotTypeId = row.plotTypeId;
    const plotSize = row.plotSize;
    this.selectedPlotMandiId = mandiId;
    this.selectedPlotTypeId = plotTypeId;
    this.selectedPlotSize = plotSize;

    this.service
      .getPropertyDetailsByMandiPlot(mandiId, plotTypeId, plotNo, plotSize, true)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.plotDetailLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res: any) => {
          const d = res?.data ?? res;
          if (d) {
            this.balanceData = this.buildBalanceDataFromResponse(d, plotNo, row);
            this.plotDetail = this.balanceData.propertyInfo;
          } else {
            this.plotDetailError = 'No data found for this plot.';
          }
          this.cdr.detectChanges();
        },
        error: (err: any) => {
          this.plotDetailError = err?.error?.message || 'Failed to load plot details. Please try again.';
          this.cdr.detectChanges();
        },
      });
  }

  downloadPlotDetailsPdf(): void {
    if (this.isDownloadingPlotPdf) return;

    if (this.selectedPlotMandiId === null || this.selectedPlotTypeId === null || !this.selectedPlotNo) {
      console.error('Cannot download plot details PDF without the selected plot parameters.');
      alert('Unable to download the plot details PDF. Please select a plot and try again.');
      return;
    }

    this.isDownloadingPlotPdf = true;
    this.pdfDownloadService
      .downloadPlotDetailsPdf(
        this.selectedPlotMandiId,
        this.selectedPlotTypeId,
        this.selectedPlotNo,
        this.selectedPlotSize,
        true,
        this.selectedHeaderId
      )
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.isDownloadingPlotPdf = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        error: (err: any) => {
          console.error('Error downloading plot details PDF:', err);
          alert('Failed to download the plot details PDF. Please try again.');
        },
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

  private buildBalanceDataFromResponse(d: any, plotNo: string, row: PlotSummaryRow): PropertyBalanceResponse {
    if (d.propertyInfo && d.initialDeposits) {
      return {
        ...d,
        propertyInfo: {
          ...d.propertyInfo,
          plotNo: d.propertyInfo.plotNo || plotNo,
          plotType: d.propertyInfo.plotType || row.plotType,
          sizeOfPlot: d.propertyInfo.sizeOfPlot || row.plotSize,
          mandiName: d.propertyInfo.mandiName || this.selectedMandiLabel || '',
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

    const dueInstallments = scheduleRows.map((item: any, index: number) => ({
      installmentNo: item.installmentNo ?? item.installmentLabel ?? `Installment ${index + 1}`,
      dueDate: this.formatDate(item.calculatedDueDate ?? item.dueDate ?? item.due_date),
      dueAmount: this.coerceNumber(item.basePrincipal ?? item.baseAmount ?? item.dueAmount ?? item.principalAmount ?? 0),
      interest: this.coerceNumber(item.interest ?? item.interestAmount ?? item.accumulatedInterest ?? 0),
      totalDueAmount: this.coerceNumber(
        item.totalEstimatedAmount ?? item.totalDueAmount ?? item.totalWithInterest ??
        (this.coerceNumber(item.basePrincipal ?? item.baseAmount ?? item.dueAmount ?? item.principalAmount ?? 0) +
          this.coerceNumber(item.interest ?? item.interestAmount ?? item.accumulatedInterest ?? 0))
      )
    }));

    const plotTypeName = d.plotType ?? d.plotTypeName ?? row?.plotType ?? '';

    const initialDeposit = sorted[0]
      ? {
        receiptNo: sorted[0].receiptNo ?? '',
        receiptDate: this.formatDate(sorted[0].receiptDate),
        draftChequeRtgsNo: sorted[0].draftNo ?? sorted[0].draftChequeRtgsNo ?? '',
        draftChequeRtgsDate: this.formatDate(sorted[0].draftDate ?? sorted[0].draftChequeRtgsDate),
        paymentMode: sorted[0].paymentMode ?? '-',
        bank: sorted[0].draftBank ?? sorted[0].bank ?? '-',
        amount: Number(sorted[0].draftAmount ?? sorted[0].amount) || 0
      }
      : null;

    const installmentReceipts = sorted.slice(1).map((r: any) => ({
      receiptNo: r.receiptNo ?? '',
      receiptDate: this.formatDate(r.receiptDate),
      draftNo: r.draftNo ?? '',
      draftRtgsDate: this.formatDate(r.draftDate ?? r.draftRtgsDate),
      paymentMode: r.paymentMode ?? '-',
      draftRtgsBank: r.draftBank ?? r.draftRtgsBank ?? '-',
      draftAmount: Number(r.draftAmount) || 0
    }));

    const totalReceived = sorted.reduce(
      (sum, r) => sum + (Number(r.draftAmount ?? r.amount) || 0),
      0
    );
    const finalBidPrice = Number(d.finalBidPrice ?? d.allotmentAmount) || 0;
    const totalBalance = Math.max(finalBidPrice - totalReceived, 0);

    const futureInstallmentRows =
      Array.isArray(d.otherfutureInstallments) && d.otherfutureInstallments.length
        ? d.otherfutureInstallments
        : Array.isArray(d.futureInstallments)
          ? d.futureInstallments
          : [];
    const otherfutureInstallments = futureInstallmentRows.map((item: any) => ({
      diaryNo: String(item.diaryNo ?? item.receiptNo ?? ''),
      diaryDate: this.formatDate(item.diaryDate ?? item.receiptDate),
      draftNo: String(item.draftNo ?? ''),
      draftDate: this.formatDate(item.draftDate ?? item.draftRtgsDate),
      paymentMode: String(item.paymentMode ?? '-'),
      draftBank: String(item.draftBank ?? item.draftRtgsBank ?? item.bank ?? '-'),
      dueAmount: this.coerceNumber(item.dueAmount ?? item.draftAmount ?? item.amount),
    }));
    const otherAmountRows =
      Array.isArray(d.otherAmounts) && d.otherAmounts.length
        ? d.otherAmounts
        : Array.isArray(d.otherAmountReceivedInstallments)
          ? d.otherAmountReceivedInstallments
          : [];
    const otherAmounts = otherAmountRows.map((item: any) => ({
      paymentType: String(item.paymentType ?? item.remarks ?? ''),
      receiptNo: String(item.receiptNo ?? item.diaryNo ?? ''),
      receiptDate: this.formatDate(item.receiptDate ?? item.diaryDate),
      draftNo: String(item.draftNo ?? ''),
      draftRtgsDate: this.formatDate(item.draftRtgsDate ?? item.draftDate),
      paymentMode: String(item.paymentMode ?? '-'),
      draftRtgsBank: String(item.draftRtgsBank ?? item.draftBank ?? item.bank ?? '-'),
      draftAmount: this.coerceNumber(item.draftAmount ?? item.otherAmount ?? item.amount),
    }));

    return {
      propertyInfo: {
        allotteeCode: d.propertyCode ?? d.allotteeCode ?? '',
        agencyName: d.agencyName ?? 'Mandi Board',
        mandiName: d.mandiName ?? this.selectedMandiLabel ?? '',
        nameOfAllottee: d.bidderName ?? d.nameOfAllottee ?? d.alloteeName ?? '',
        fatherOrHusbandName: nameWithoutRelationshipPrefix(
          d.fatherOrHusbandName ?? d.alloteeFatherName
        ),
        plotNo: d.plotNo != null ? String(d.plotNo) : (plotNo || ''),
        address: d.address ?? '',
        sizeOfPlot: d.plotSize ?? (row?.plotSize || ''),
        plotType: plotTypeName,
        allotmentDate: this.formatDate(d.allotmentDate),
        finalBidPrice: finalBidPrice,
        auctionDate: this.formatDate(d.auctionDate)
      },
      initialDeposits: Array.isArray(d.initialDeposits) && d.initialDeposits.length ? d.initialDeposits : (initialDeposit ? [initialDeposit] : []),
      dueInstallments: Array.isArray(d.dueInstallments) && d.dueInstallments.length ? d.dueInstallments : dueInstallments,
      installmentReceipts: Array.isArray(d.installmentReceipts) && d.installmentReceipts.length ? d.installmentReceipts : installmentReceipts,
      futureInstallments: Array.isArray(d.futureInstallments) ? d.futureInstallments : [],
      otherfutureInstallments,
      otherAmounts,
      interestAndPenaltyDetails: Array.isArray(d.interestAndPenaltyDetails)
        ? d.interestAndPenaltyDetails
        : Array.isArray(d.installmentCalculations)
          ? d.installmentCalculations
          : [],
      summary: d.summary ? d.summary : {
        rebate: 0,
        totalPaymentReceivedTillDate: totalReceived,
        totalBalanceFromSaleOfPlot: totalBalance,
        interestOnLateInstallments: 0,
        penaltyOnLateInstallments: 0,
        totalRecoverableAmount: totalBalance
      }
    };
  }

  // getTotal(rows: Array<Record<string, any>> | null | undefined, field: string): number {
  //   const safeRows = rows ?? [];
  //   return safeRows.reduce((sum, row) => sum + (Number(row?.[field]) || 0), 0);
  // }

  // getRateOfInterest(): number {
  //   const propertyDate =
  //     this.balanceData?.propertyInfo?.allotmentDate ||
  //     this.balanceData?.propertyInfo?.auctionDate ||
  //     '';

  //   if (!propertyDate) {
  //     return 0;
  //   }

  //   const dateParts = propertyDate.split('-');
  //   if (dateParts.length !== 3) {
  //     return 0;
  //   }

  //   const year = Number(dateParts[2]);
  //   if (isNaN(year)) {
  //     return 0;
  //   }

  //   return (year <= 1992) ? 6 : 12;
  // }

  printReport(): void {
    window.print();
  }
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get mandiControl() {
    return this.filterForm.get('mandi');
  }

  get selectedMandiLabel(): string {
    const value = this.mandiControl?.value;
    if (!value) return '';
    const match = this.mandiOptions.find((m) => m.mandiId == value || m.value == value);
    return match?.mandiName ?? match?.label ?? '';
  }

  loadMandis(): void {
    this.isLoadingMandis = true;
    this.cdr.detectChanges();

    this.reportService
      .getMandisForPropertyReport()
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.isLoadingMandis = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res: any) => {
          const list = res?.data || (Array.isArray(res) ? res : []);
          this.mandiOptions = list.map((item: any) => ({
            mandiId: item.mandiId ?? item.MandiId,
            mandiName: item.mandiName ?? item.MandiName,
            districtId: item.districtId ?? item.DistrictId,
            value: item.mandiId ?? item.MandiId,
            label: item.mandiName ?? item.MandiName,
          }));
          this.cdr.detectChanges();
        },
        error: (err: any) => {
          console.error('Error fetching mandis:', err);
          this.cdr.detectChanges();
        },
      });
  }

  private fetchMandiSummary(mandi: string | number, pageIndex: number = 0, pageSize: number = this.pageSize): void {
    this.loading = true;
    this.searched = true;
    this.errorMessage = '';
    this.pageIndex = pageIndex;
    this.pageSize = pageSize;
    this.cdr.detectChanges();

    const pageNumber = pageIndex + 1;

    this.reportService
      .getPlotWiseConsolidateDetails(mandi, pageNumber, pageSize)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res: any) => {
          const pagedData = res?.data ?? res?.Data ?? res;
          const rawList = pagedData?.data ?? pagedData?.Data ?? (Array.isArray(pagedData) ? pagedData : []);

          this.totalRecords = Number(
            pagedData?.totalRecords ??
            pagedData?.TotalRecords ??
            (rawList.length > 0 ? (rawList[0]?.totalRecords ?? rawList[0]?.TotalRecords ?? rawList.length) : 0)
          );

          this.pagedRows = rawList.map((row: any) => ({
            plotType: row.plotType ?? row.PlotType ?? '',
            plotTypeId: Number(row.plotTypeId ?? row.PlotTypeId ?? 0),
            plotSize: row.plotSize ?? row.PlotSize ?? '',
            totalPlots: Number(row.totalPlots ?? row.TotalPlots ?? 0),
            totalSoldPlots: Number(row.totalSoldPlots ?? row.TotalSoldPlots ?? 0),
            totalUnsoldPlots: Number(row.totalUnsoldPlots ?? row.TotalUnsoldPlots ?? 0),
            allPlots: row.allPlots ?? row.AllPlots ?? '',
            soldPlots: row.soldPlots ?? row.SoldPlots ?? '',
            unsoldPlots: row.unsoldPlots ?? row.UnsoldPlots ?? '',
          }));

          this.allRows = this.pagedRows;

          // Mandi-level totals: priority to backend/SP, fallback to current rows
          const backendMandiPlots = pagedData?.mandiTotalPlots ?? pagedData?.MandiTotalPlots ?? rawList[0]?.mandiTotalPlots ?? rawList[0]?.MandiTotalPlots;
          const backendSoldPlots = pagedData?.mandiTotalSoldPlots ?? pagedData?.MandiTotalSoldPlots ?? rawList[0]?.mandiTotalSoldPlots ?? rawList[0]?.MandiTotalSoldPlots;
          const backendUnsoldPlots = pagedData?.mandiTotalUnsoldPlots ?? pagedData?.MandiTotalUnsoldPlots ?? rawList[0]?.mandiTotalUnsoldPlots ?? rawList[0]?.MandiTotalUnsoldPlots;

          this.totalMandiPlots = backendMandiPlots != null
            ? Number(backendMandiPlots)
            : this.pagedRows.reduce((sum, r) => sum + (Number(r.totalPlots) || 0), 0);

          this.totalMandiSoldPlots = backendSoldPlots != null
            ? Number(backendSoldPlots)
            : this.pagedRows.reduce((sum, r) => sum + (Number(r.totalSoldPlots) || 0), 0);

          this.totalMandiUnsoldPlots = backendUnsoldPlots != null
            ? Number(backendUnsoldPlots)
            : this.pagedRows.reduce((sum, r) => sum + (Number(r.totalUnsoldPlots) || 0), 0);

          if (this.pagedRows.length === 0 && res?.message) {
            this.errorMessage = res.message;
          }
          this.cdr.detectChanges();
        },
        error: (err: any) => {
          this.errorMessage = err?.error?.message || 'Error fetching plot consolidate details.';
          this.allRows = [];
          this.pagedRows = [];
          this.totalRecords = 0;
          this.totalMandiPlots = 0;
          this.totalMandiSoldPlots = 0;
          this.totalMandiUnsoldPlots = 0;
          this.cdr.detectChanges();
        },
      });
  }

  private resetResults(): void {
    this.allRows = [];
    this.pagedRows = [];
    this.totalRecords = 0;
    this.totalMandiPlots = 0;
    this.totalMandiSoldPlots = 0;
    this.totalMandiUnsoldPlots = 0;
    this.searched = false;
    this.loading = false;
    this.errorMessage = '';
    this.pageIndex = 0;
    this.cdr.detectChanges();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    const mandi = this.selectedMandiId ?? this.filterForm.get('mandi')?.value;
    if (mandi) {
      this.fetchMandiSummary(mandi, this.pageIndex, this.pageSize);
    }
  }

  rowNumber(indexInPage: number): number {
    return this.pageIndex * this.pageSize + indexInPage + 1;
  }

  onClear(): void {
    this.filterForm.reset({ mandi: '' });
  }

  exportToExcel(): void {
    const mandi = this.selectedMandiId ?? this.filterForm.get('mandi')?.value;
    if (!mandi) return;

    this.isExportingExcel = true;
    this.cdr.detectChanges();

    this.reportService
      .exportPlotWiseConsolidateDetails(mandi)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.isExportingExcel = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (blob: Blob) => {
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          const timestamp = new Date().toISOString().split('T')[0];
          const mandiName = (this.selectedMandiLabel || `Mandi_${mandi}`).replace(/[^a-zA-Z0-9_-]/g, '_');
          link.download = `PlotWiseConsolidateDetails_${mandiName}_${timestamp}.xlsx`;
          link.click();
          window.URL.revokeObjectURL(url);
        },
        error: (err: any) => {
          console.error('Error downloading Excel file:', err);
          alert('Failed to export Excel file. Please try again.');
        },
      });
  }

  exportToPdf(): void {
    const mandi = this.selectedMandiId ?? this.filterForm.get('mandi')?.value;
    if (!mandi) return;

    this.isExportingPdf = true;
    this.cdr.detectChanges();

    this.reportService
      .exportPlotWiseConsolidateDetailsPdf(mandi)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.isExportingPdf = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (blob: Blob) => {
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          const timestamp = new Date().toISOString().split('T')[0];
          const mandiName = (this.selectedMandiLabel || `Mandi_${mandi}`).replace(/[^a-zA-Z0-9_-]/g, '_');
          link.download = `PlotWiseConsolidateDetails_${mandiName}_${timestamp}.pdf`;
          link.click();
          window.URL.revokeObjectURL(url);
        },
        error: (err: any) => {
          console.error('Error downloading PDF file:', err);
          alert('Failed to export PDF file. Please try again.');
        },
      });
  }

  private generateExcelFile(rows: PlotSummaryRow[]): void {
    if (!rows.length) return;

    const totalPlots = rows.reduce((sum, r) => sum + (Number(r.totalPlots) || 0), 0);
    const soldPlots = rows.reduce((sum, r) => sum + (Number(r.totalSoldPlots) || 0), 0);
    const unsoldPlots = rows.reduce((sum, r) => sum + (Number(r.totalUnsoldPlots) || 0), 0);

    let tableRows = '';
    for (const r of rows) {
      tableRows += `
        <tr>
          <td style="border: 1px solid black; text-align: left; mso-number-format: '\\@';">${r.plotType || ''}</td>
          <td style="border: 1px solid black; text-align: left; mso-number-format: '\\@';">${r.plotSize || ''}</td>
          <td style="border: 1px solid black; text-align: right; mso-number-format: '#,##0';">${r.totalPlots ?? 0}</td>
          <td style="border: 1px solid black; text-align: left; mso-number-format: '\\@';">${r.allPlots || ''}</td>
          <td style="border: 1px solid black; text-align: left; mso-number-format: '\\@';">${r.soldPlots || ''}</td>
          <td style="border: 1px solid black; text-align: left; mso-number-format: '\\@';">${r.unsoldPlots || ''}</td>
        </tr>`;
    }

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
        <!--[if gte mso 9]>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
                <x:Name>Sheet1</x:Name>
                <x:WorksheetOptions>
                  <x:DisplayGridlines/>
                </x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorksheets>
          </x:ExcelWorkbook>
        </xml>
        <![endif]-->
        <style>
          table { border-collapse: collapse; font-family: Calibri, Arial, sans-serif; font-size: 11pt; }
          th { border: 1px solid black; font-weight: bold; background-color: #ffffff; padding: 4px 6px; }
          td { padding: 4px 6px; }
        </style>
      </head>
      <body>
        <table>
          <tr>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
          </tr>
          <tr>
            <th style="border: 1px solid black; text-align: left;">Plot Type</th>
            <th style="border: 1px solid black; text-align: left;">Plot Size</th>
            <th style="border: 1px solid black; text-align: left;">Total Plot</th>
            <th style="border: 1px solid black; text-align: left;">AllPlotsNumber</th>
            <th style="border: 1px solid black; text-align: left;">Sold Plots</th>
            <th style="border: 1px solid black; text-align: left;">UnSold Plots</th>
          </tr>
          ${tableRows}
          <tr>
            <td style="border: 1px solid black;"></td>
            <td style="border: 1px solid black; font-weight: bold; text-align: right;">Total</td>
            <td style="border: 1px solid black; font-weight: bold; text-align: right; mso-number-format: '#,##0';">${totalPlots}</td>
            <td style="border: 1px solid black;"></td>
            <td style="border: 1px solid black; font-weight: bold; text-align: right; mso-number-format: '#,##0';">${soldPlots}</td>
            <td style="border: 1px solid black; font-weight: bold; text-align: right; mso-number-format: '#,##0';">${unsoldPlots}</td>
          </tr>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `PlotWiseConsolidateDetails_${this.selectedMandiLabel || 'Report'}.xls`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  printTable(): void {
    window.print();
  }

  get totalTotalPlots(): number {
    return this.totalMandiPlots;
  }
  get totalSoldPlots(): number {
    return this.totalMandiSoldPlots;
  }
  get totalUnsoldPlots(): number {
    return this.totalMandiUnsoldPlots;
  }
}