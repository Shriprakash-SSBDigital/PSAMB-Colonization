import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ChangeDetectorRef, Component } from '@angular/core';
import { Propertybidderregn } from '../../core/service/Property-Bidder-RegnService/propertybidderregn';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-mandiwise-plot-balance',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './mandiwise-plot-balance.html',
  styleUrl: './mandiwise-plot-balance.scss',
})
export class MandiwisePlotBalance {
  filterForm!: FormGroup;

  districts: any[] = [];
  marketCommittees: any[] = [];
  mandis: any[] = [];
  isSubmitted: boolean = false;
  totalRecords: number = 10;

  constructor(private fb: FormBuilder, private cdr: ChangeDetectorRef, private service: Propertybidderregn) {}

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
        this.districts = res?.data || res || [];
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.districts = [];
        console.error('Error loading districts:', err);
        this.cdr.detectChanges();
      }
    });
  }
  onCalculateBalance() {
    this.isSubmitted = true;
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
          this.marketCommittees = res?.data || res || [];
          this.cdr.detectChanges();
        },
        error: (err: any) => console.error('Error loading market committees:', err)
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
          this.mandis = res?.data || res || [];
          this.cdr.detectChanges();
        },
        error: (err: any) => console.error('Error loading mandis:', err)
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
}
