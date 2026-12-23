import { Component, EventEmitter, Output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';

export interface PropertySiteMapFormValues {
  branchName: string;
  mandiName: string;
  plotType: string;
  plotNo: string;
  plotSize: string;
  allotteeName: string;
  fatherHusbandName: string;
  mobileNo: string;
  emailId: string;
  panNumber: string;
  allotteeAddress: string;
}

@Component({
  selector: 'app-citizen-service-property-site-map',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './citizen-service-property-site-map.html',
  styleUrl: './citizen-service-property-site-map.scss',
})
export class CitizenServicePropertySiteMap {
  @Output() backRequested = new EventEmitter<void>();
  @Output() formSubmitted = new EventEmitter<PropertySiteMapFormValues>();

  readonly siteMapForm = new FormGroup({
    branchName: new FormControl('', { nonNullable: true }),
    mandiName: new FormControl('', { nonNullable: true }),
    plotType: new FormControl('', { nonNullable: true }),
    plotNo: new FormControl('', { nonNullable: true }),
    plotSize: new FormControl('', { nonNullable: true }),
    allotteeName: new FormControl('', { nonNullable: true }),
    fatherHusbandName: new FormControl('', { nonNullable: true }),
    mobileNo: new FormControl('', { nonNullable: true }),
    emailId: new FormControl('', { nonNullable: true }),
    panNumber: new FormControl('', { nonNullable: true }),
    allotteeAddress: new FormControl('', { nonNullable: true }),
  });

  onSubmit(): void {
    this.formSubmitted.emit(this.siteMapForm.getRawValue());
  }
}
