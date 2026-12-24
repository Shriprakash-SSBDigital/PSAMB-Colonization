import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { PropertySummary, PropertySummaryData } from '../../core/service/property-summary';

@Component({
  selector: 'app-about-us',
  standalone: true,
  templateUrl: './about-us.html',
  styleUrl: './about-us.scss',
})
export class AboutUs implements OnInit {
  soldProperties = 0;
  totalMandis = 0 ;

    constructor(private propertySummary: PropertySummary, private cdr: ChangeDetectorRef) {}

    ngOnInit(): void {
      this.propertySummary.getPropertySummary().subscribe({
        next: (summary) => this.applyPropertySummary(summary),
        error: (error) => {
          console.error('Failed to load property summary:', error);
        }
      });
    }

    private applyPropertySummary(summary: PropertySummaryData): void {
      this.soldProperties = summary?.soldProperties ?? 0;
      this.totalMandis = summary?.totalMandis ?? 0;
      this.cdr.detectChanges();
    }
}
