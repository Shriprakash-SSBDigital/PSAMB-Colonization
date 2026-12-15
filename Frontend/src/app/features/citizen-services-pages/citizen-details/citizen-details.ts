import { ChangeDetectorRef, Component, Input } from '@angular/core';
import { Propertybidderregn } from '../../../core/service/Property-Bidder-RegnService/propertybidderregn';
interface AllotteeDetails {
  allotteeCode: string;
  nameOfAllottee: string;
  fatherOrHusbandName: string;
  mobileNo: string;
  email: string;
  auctionDate: string;
  allotmentDate: string | null;
  finalBidPrice: number;
  mandiName: string;
  plotType: string;
  plotNumber: string;
  sizeOfPlot: string;
  address: string;
}

@Component({
  selector: 'app-citizen-details',
  standalone: true,
  templateUrl: './citizen-details.html',
  styleUrl: './citizen-details.scss',
})
export class CitizenDetails {
  allotteeDetails: AllotteeDetails = {
    allotteeCode: '',
    nameOfAllottee: '',
    fatherOrHusbandName: '',
    mobileNo: '',
    email: '',
    auctionDate: '',
    allotmentDate: null,
    finalBidPrice: 0,
    mandiName: '',
    plotType: '',
    plotNumber: '',
    sizeOfPlot: '',
    address: ''
  };

  serviceCharge = 150;
  gstPercentage = 18;
  gstCharge = 27;
  totalPayableAmount = 177;

  constructor(
    private readonly service: Propertybidderregn,
    private readonly cdr: ChangeDetectorRef
  ) {}

  @Input()
  set allotteeCode(code: string) {
    const allotteeCode = (code || '').trim();
    this.allotteeDetails = {
      ...this.allotteeDetails,
      allotteeCode
    };

    if (allotteeCode) {
      this.loadAllotteeDetails(allotteeCode);
    }
  }

  get allotteeCode(): string {
    return this.allotteeDetails.allotteeCode;
  }

  private loadAllotteeDetails(allotteeCode: string): void {
    this.service.GetPropertyEAuctionDetailsByPropertyCodeAsync(allotteeCode).subscribe({
      next: response => {
        const details = response?.data?.[0] ?? response?.data ?? response?.[0];
        if (!details) {
          return;
        }

        this.allotteeDetails = {
          allotteeCode: details.allotteeCode ?? details.AllotteeCode ?? details.propertyCode ?? allotteeCode,
          nameOfAllottee: details.nameOfAllottee ?? details.NameOfAllottee ?? details.bidderName ?? '',
          fatherOrHusbandName: details.fatherOrHusbandName ?? details.alloteeFatherName ?? '',
          mobileNo: details.mobileNo ?? details.MobileNo ?? '',
          email: details.email ?? details.Email ?? '',
          auctionDate: this.formatDate(details.auctionDate ?? details.AuctionDate),
          allotmentDate: this.formatDate(
            details.allotmentDate ?? details.AllotmentDate ?? details.dateOfAllotment ?? details.DateOfAllotment
          ) || null,
          finalBidPrice: Number(details.finalBidPrice ?? details.FinalBidPrice ?? 0),
          mandiName: details.mandiName ?? '',
          plotType: details.plotType ?? details.plotTypeName ?? '',
          plotNumber: details.plotNumber ?? details.plotNo ?? '',
          sizeOfPlot: details.sizeOfPlot ?? details.plotSize ?? '',
          address: details.address ?? ''
        };
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Failed to load allottee details:', error);
        this.cdr.detectChanges();
      }
    });
  }

  private formatDate(value: unknown): string {
    if (!value) {
      return '';
    }

    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${day}-${month}-${date.getFullYear()}`;
  }
}
