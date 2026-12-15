import { CommonModule, Location } from '@angular/common';
import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { Userservice } from '../../../core/service/UserService/userservice';
import { CitizenDetails } from '../citizen-details/citizen-details';
import { CitizenDocumentsUpload } from '../citizen-documents-upload/citizen-documents-upload';

@Component({
  selector: 'app-citizen-services-layout',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CitizenDetails, CitizenDocumentsUpload],
  templateUrl: './citizen-services-layout.html',
  styleUrl: './citizen-services-layout.scss',
})
export class CitizenServicesLayout implements OnInit, OnDestroy {
  @Input() header = 'Citizen Services';

  transferForm: FormGroup;
  allotteeCodes: string[] = [];
  isLoadingAllotteeCodes = false;
  selectedAllotteeCode = '';

  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly fb: FormBuilder,
    private readonly route: ActivatedRoute,
    private readonly userService: Userservice,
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
      });

    this.route.data
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => {
        const routeHeader = data['header'] || data['title'];
        if (routeHeader) {
          this.header = String(routeHeader);
        }
      });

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
