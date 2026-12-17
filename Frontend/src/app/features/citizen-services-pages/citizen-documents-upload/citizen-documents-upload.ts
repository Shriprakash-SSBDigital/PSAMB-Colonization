import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
} from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Observable, Subject, Subscription, forkJoin, of } from 'rxjs';
import { catchError, map, takeUntil } from 'rxjs/operators';
import {
  CitizenServiceApi,
  RequiredDocument,
} from '../../../core/service/CitizenService/citizen-service';
import {
  FileService,
  FileUploadPayload,
} from '../../../core/service/FileService/file-service';
import { ToastService } from '../../../core/service/ToasterService/toastservice';
import { environment } from '../../../../environments/environment.development';

export interface UploadedDocumentInfo {
  userDocumentId: number;
  storedFileName: string;
  relativePath: string;
  fileUrl: string;
}

export interface UploadedDocumentSummary {
  documentTypeId: number;
  documentCategoryId: number;
  label: string;
  file: File | null;
  uploadedInfo: UploadedDocumentInfo | null;
}

@Component({
  selector: 'app-citizen-documents-upload',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './citizen-documents-upload.html',
  styleUrl: './citizen-documents-upload.scss',
})
export class CitizenDocumentsUpload implements OnChanges, OnDestroy {
  @Input({ required: true }) serviceId!: number;
  @Input() allotteeCode = '';
  @Input() sessionId = '';

  @Output() documentsSubmitted = new EventEmitter<UploadedDocumentSummary[]>();

  documents: RequiredDocument[] = [];
  loading = false;
  submitting = false;
  errorMessage = '';

  uploadingStates: Record<number, boolean> = {};
  uploadErrors: Record<number, string> = {};
  uploadedDocs: Record<number, UploadedDocumentInfo> = {};

  uploadForm = new FormGroup({
    documents: new FormArray<FormControl<File | null>>([]),
  });

  private readonly destroy$ = new Subject<void>();
  private loadSubscription?: Subscription;
  private readonly uploadSubscriptions: Record<number, Subscription> = {};

  constructor(
    private readonly citizenServiceApi: CitizenServiceApi,
    private readonly fileService: FileService,
    private readonly toastService: ToastService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  get documentControls(): FormArray<FormControl<File | null>> {
    return this.uploadForm.controls.documents;
  }

  get uploadedCount(): number {
    return this.documents.filter((_, i) => !!this.documentControls.at(i)?.value).length;
  }

  get requiredCount(): number {
    return this.documents.filter((doc) => doc.isRequired).length;
  }

  get isAnyUploading(): boolean {
    return Object.values(this.uploadingStates).some(Boolean);
  }

  validate(): boolean {
    this.uploadForm.markAllAsTouched();
    return this.uploadForm.valid && !this.isAnyUploading;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['serviceId']) {
      if (this.serviceId && Number(this.serviceId) > 0) {
        this.loadDocuments();
      } else {
        this.resetState();
      }
    }
  }

  ngOnDestroy(): void {
    this.loadSubscription?.unsubscribe();
    Object.values(this.uploadSubscriptions).forEach((sub) => sub.unsubscribe());
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadDocuments(): void {
    this.loadSubscription?.unsubscribe();
    this.resetState();
    this.loading = true;

    this.loadSubscription = this.citizenServiceApi
      .getServiceDocuments(Number(this.serviceId))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (docs) => {
          this.documents = docs;
          this.buildDocumentFormControls(docs);
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.errorMessage = 'Unable to load required documents for this service.';
          this.loading = false;
          this.cdr.detectChanges();
        },
      });
  }

  onFileSelected(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    const control = this.documentControls.at(index);
    const document = this.documents[index];
    if (!control || !document) {
      return;
    }

    this.uploadSubscriptions[index]?.unsubscribe();
    delete this.uploadSubscriptions[index];
    delete this.uploadedDocs[index];
    delete this.uploadErrors[index];
    this.uploadingStates[index] = false;

    control.setValue(null);
    control.setErrors(null);
    control.updateValueAndValidity();

    if (!file) {
      return;
    }

    const extension = this.getFileExtension(file.name);
    if (!extension || !document.allowedExtensions.includes(extension)) {
      control.setErrors({ invalidExtension: true });
      control.markAsTouched();
      input.value = '';
      return;
    }

    if (file.size > document.maxFileSize) {
      control.setErrors({ maxSize: true });
      control.markAsTouched();
      input.value = '';
      return;
    }

    control.setValue(file);
    control.markAsDirty();
    control.markAsTouched();

    this.uploadSingleFile(file, index);
  }

  removeFile(index: number, input: HTMLInputElement): void {
    this.uploadSubscriptions[index]?.unsubscribe();
    delete this.uploadSubscriptions[index];
    delete this.uploadedDocs[index];
    delete this.uploadErrors[index];
    this.uploadingStates[index] = false;

    const control = this.documentControls.at(index);
    control?.reset(null);
    control?.updateValueAndValidity();
    input.value = '';
  }

  submitDocuments(): void {
    this.uploadForm.markAllAsTouched();

    if (this.isAnyUploading) {
      this.toastService.info('Please wait while documents finish uploading.');
      return;
    }

    if (this.uploadForm.invalid) {
      this.toastService.warning(
        'Please upload all required documents in a valid format and size.',
        'Validation Error'
      );
      return;
    }

    const pendingUploads: Array<{ index: number; obs: Observable<boolean> }> = [];

    this.documents.forEach((_, index) => {
      const file = this.documentControls.at(index)?.value;
      if (file && !this.uploadedDocs[index]) {
        pendingUploads.push({
          index,
          obs: this.uploadSingleFileObservable(file, index),
        });
      }
    });

    if (pendingUploads.length === 0) {
      this.finalizeSubmission();
      return;
    }

    this.submitting = true;
    forkJoin(pendingUploads.map((item) => item.obs))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (results) => {
          this.submitting = false;
          if (results.every(Boolean)) {
            this.finalizeSubmission();
          } else {
            this.toastService.error(
              'Some documents failed to upload. Please retry.',
              'Upload Error'
            );
          }
          this.cdr.detectChanges();
        },
        error: () => {
          this.submitting = false;
          this.toastService.error('Failed to upload documents.', 'Upload Error');
          this.cdr.detectChanges();
        },
      });
  }

  viewUploadedFile(fileUrl: string): void {
    if (!fileUrl) {
      return;
    }
    const resolvedUrl = fileUrl.startsWith('http')
      ? fileUrl
      : `${environment.documentBaseUrl}${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;
    window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
  }

  formatFileSize(bytes: number): string {
    const mb = bytes / (1024 * 1024);
    return Number.isInteger(mb) ? `${mb} MB` : `${mb.toFixed(1)} MB`;
  }

  formatExtensions(extensions: string[]): string {
    return extensions.map((ext) => ext.replace('.', '').toUpperCase()).join(', ');
  }

  private uploadSingleFile(file: File, index: number): void {
    this.uploadSubscriptions[index] = this.uploadSingleFileObservable(file, index)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          delete this.uploadSubscriptions[index];
          this.cdr.detectChanges();
        },
      });
  }

  private uploadSingleFileObservable(file: File, index: number): Observable<boolean> {
    const document = this.documents[index];
    const resolvedSessionId = this.resolveSessionId();

    if (!document || !resolvedSessionId) {
      this.uploadErrors[index] = 'User session is not available. Please re-login.';
      this.toastService.error(this.uploadErrors[index], 'Upload Error');
      return of(false);
    }

    this.uploadingStates[index] = true;
    delete this.uploadErrors[index];

    const payload: FileUploadPayload = {
      file,
      documentCategoryId: document.documentCategoryId ?? 4,
      documentTypeId: document.documentTypeId,
      documentNumber: this.allotteeCode || '',
      sessionId: resolvedSessionId,
    };

    return this.fileService.UploadFile(payload).pipe(
      map((response) => {
        this.uploadingStates[index] = false;
        if (response?.success && response?.data) {
          this.uploadedDocs[index] = {
            userDocumentId: Number(response.data.userDocumentId ?? response.data.id ?? 0),
            storedFileName: String(response.data.storedFileName ?? file.name),
            relativePath: String(response.data.relativePath ?? ''),
            fileUrl: String(response.data.fileUrl ?? response.data.relativePath ?? ''),
          };
          return true;
        }
        this.uploadErrors[index] = response?.message || 'File upload failed.';
        this.toastService.error(this.uploadErrors[index], 'Upload Error');
        return false;
      }),
      catchError((error) => {
        this.uploadingStates[index] = false;
        this.uploadErrors[index] =
          error?.error?.message || error?.message || 'File upload failed.';
        this.toastService.error(this.uploadErrors[index], 'Upload Error');
        return of(false);
      })
    );
  }

  private finalizeSubmission(): void {
    const summary: UploadedDocumentSummary[] = this.documents.map((doc, index) => ({
      documentTypeId: doc.documentTypeId,
      documentCategoryId: doc.documentCategoryId ?? 4,
      label: doc.label,
      file: this.documentControls.at(index)?.value ?? null,
      uploadedInfo: this.uploadedDocs[index] ?? null,
    }));

    this.documentsSubmitted.emit(summary);
    this.toastService.success('Documents submitted successfully.', 'Success');
  }

  private buildDocumentFormControls(docs: RequiredDocument[]): void {
    const controls = docs.map(
      (doc) =>
        new FormControl<File | null>(
          null,
          doc.isRequired ? [Validators.required] : []
        )
    );
    this.uploadForm.setControl('documents', new FormArray(controls));
  }

  private resetState(): void {
    Object.values(this.uploadSubscriptions).forEach((sub) => sub.unsubscribe());
    this.documents = [];
    this.errorMessage = '';
    this.uploadingStates = {};
    this.uploadErrors = {};
    this.uploadedDocs = {};
    this.uploadForm.setControl('documents', new FormArray<FormControl<File | null>>([]));
  }

  private getFileExtension(fileName: string): string {
    const lastDot = fileName.lastIndexOf('.');
    if (lastDot < 0) {
      return '';
    }
    return fileName.slice(lastDot).toLowerCase();
  }

  private resolveSessionId(): string {
    if (this.sessionId?.trim()) {
      return this.sessionId.trim();
    }
    try {
      const session = JSON.parse(sessionStorage.getItem('cp_session') || '{}');
      const id = session?.userSessionId ?? session?.userId ?? session?.id;
      if (id !== undefined && id !== null && String(id).trim()) {
        return String(id).trim();
      }
    } catch {}
    return (sessionStorage.getItem('userId') || '').trim();
  }
}
