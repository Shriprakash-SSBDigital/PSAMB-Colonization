import { Component, OnInit, signal } from '@angular/core';
import { DevtoolsGuardService } from './core/service/devtools-guard.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  standalone: false,
  styleUrl: './app.scss'
})
export class App implements OnInit {
  protected readonly title = signal('Frontend');

  constructor(private readonly devtoolsGuardService: DevtoolsGuardService) {}

  ngOnInit(): void {
    this.devtoolsGuardService.start();
  }
}