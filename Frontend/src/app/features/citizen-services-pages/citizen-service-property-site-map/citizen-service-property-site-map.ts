import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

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
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './citizen-service-property-site-map.html',
  styleUrl: './citizen-service-property-site-map.scss',
})
export class CitizenServicePropertySiteMap {
  @Output() backRequested = new EventEmitter<void>();
  @Output() formSubmitted = new EventEmitter<PropertySiteMapFormValues>();

  readonly siteMapForm = new FormGroup({
    branchName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
    mandiName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
    plotType: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
    plotNo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
    plotSize: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
    allotteeName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
    fatherHusbandName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
    mobileNo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(/^\d+$/), Validators.minLength(10), Validators.maxLength(10)],
    }),
    emailId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.email, Validators.maxLength(200)],
    }),
    panNumber: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
    allotteeAddress: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
  });

  onSubmit(): void {
    if (this.siteMapForm.invalid) {
      this.siteMapForm.markAllAsTouched();
      return;
    }
    this.formSubmitted.emit(this.siteMapForm.getRawValue());
  }
}
