import { CommonModule, Location } from '@angular/common';
import { Component, Input, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { Common } from '../../../core/service/CommonService/common';
import { ToastService } from '../../../core/service/ToasterService/toastservice';
import { Userservice } from '../../../core/service/UserService/userservice';
import { CitizenDetails } from '../citizen-details/citizen-details';
import { CitizenDocumentsUpload } from '../citizen-documents-upload/citizen-documents-upload';
import { CitizenServiceForm } from '../citizen-service-form/citizen-service-form';
import { CitizenServicePropertySiteMap } from '../citizen-service-property-site-map/citizen-service-property-site-map';

@Component({
  selector: 'app-citizen-services-layout',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CitizenDetails,
    CitizenServiceForm,
    CitizenDocumentsUpload,
    CitizenServicePropertySiteMap
  ],
  templateUrl: './citizen-services-layout.html',
  styleUrl: './citizen-services-layout.scss',
})
export class CitizenServicesLayout implements OnInit, OnDestroy {
  @ViewChild(CitizenServiceForm) citizenServiceForm?: CitizenServiceForm;
  @ViewChild(CitizenDocumentsUpload) citizenDocumentsUpload?: CitizenDocumentsUpload;

  @Input() header = 'Citizen Services';
  @Input() serviceId = 0;

  transferForm: FormGroup;
  allotteeCodes: string[] = [];
  isLoadingAllotteeCodes = false;
  selectedAllotteeCode = '';
  sessionId = '';
  isSubmitting = false;

  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly fb: FormBuilder,
    private readonly route: ActivatedRoute,
    private readonly userService: Userservice,
    private readonly commonService: Common,
    private readonly toastService: ToastService,
    private readonly location: Location
  ) {
    this.transferForm = this.fb.group({
      allotteeCode: ['']
    });
  }

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        const header = params.get('header');
        if (header) {
          this.header = header;
        }
        const serviceIdParam = Number(params.get('serviceId'));
        if (Number.isFinite(serviceIdParam) && serviceIdParam > 0) {
          this.serviceId = serviceIdParam;
        }
      });

    this.route.data
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => {
        const routeHeader = data['header'] || data['title'];
        if (routeHeader) {
          this.header = String(routeHeader);
        }
        const routeServiceId = Number(data['serviceId']);
        if (Number.isFinite(routeServiceId) && routeServiceId > 0) {
          this.serviceId = routeServiceId;
        }
      });

    this.loadUserSession();
    this.loadAllotteeCodes();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  goBack(): void {
    this.location.back();
  }

  onAllotteeCodeChange(): void {
    this.selectedAllotteeCode =
      this.transferForm.get('allotteeCode')?.value?.toString().trim() || '';
  }

  onFinalSubmit(): void {
    if (!this.selectedAllotteeCode) {
      this.toastService.warning('Please select an Allottee Code.', 'Validation Error');
      return;
    }

    const serviceFormResult = this.citizenServiceForm?.validateAndGetData() ?? {
      valid: true,
      data: null,
    };
    if (!serviceFormResult.valid) {
      this.toastService.warning(
        'Please fill all required service form fields.',
        'Validation Error'
      );
      return;
    }

    if (this.citizenDocumentsUpload?.isAnyUploading) {
      this.toastService.info('Please wait while documents finish uploading.');
      return;
    }

    if (this.citizenDocumentsUpload && !this.citizenDocumentsUpload.validate()) {
      this.toastService.warning(
        'Please upload all required documents in a valid format and size.',
        'Validation Error'
      );
      return;
    }

    this.isSubmitting = true;
    this.citizenDocumentsUpload?.submitDocuments();
    this.isSubmitting = false;
  }

  private loadAllotteeCodes(): void {
    const userId = this.getSessionUserId();
    if (!userId) {
      this.allotteeCodes = [];
      return;
    }

    this.isLoadingAllotteeCodes = true;
    this.userService.GetVerifiedAllotteeCodes(userId).subscribe({
      next: response => {
        const rows = response?.data ?? [];
        this.allotteeCodes = rows
          .map((row: any) =>
            String(row?.allotteeCode ?? row?.AllotteeCode ?? row?.propertyCode ?? '').trim()
          )
          .filter((code: string, index: number, codes: string[]) =>
            code && codes.indexOf(code) === index
          );

        if (this.allotteeCodes.length) {
          this.transferForm.patchValue({ allotteeCode: this.allotteeCodes[0] });
          this.onAllotteeCodeChange();
        }
        this.isLoadingAllotteeCodes = false;
      },
      error: () => {
        this.allotteeCodes = [];
        this.isLoadingAllotteeCodes = false;
      }
    });
  }

  private loadUserSession(): void {
    this.commonService
      .getProfileDetailsByUserId()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          const userSessionId = String(res?.data?.userSessionId ?? '').trim();
          this.sessionId = userSessionId || this.getSessionUserId();
        },
        error: () => {
          this.sessionId = this.getSessionUserId();
      }
    });
  }

  private getSessionUserId(): string {
    try {
      const session = JSON.parse(sessionStorage.getItem('cp_session') || '{}');
      const userId = session?.userId ?? session?.id;
      if (userId !== undefined && userId !== null && String(userId).trim()) {
        return String(userId).trim();
      }
    } catch {}

    return (sessionStorage.getItem('userId') || '').trim();
  }
}
