import { Component, input, output } from '@angular/core';
import { LucideMenu, LucideCircleUserRound } from '@lucide/angular';
import { DEMO_CONFIG } from '@config/demo.config';

@Component({
  selector: 'app-header',
  imports: [LucideMenu, LucideCircleUserRound],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  readonly pageTitle = input('Inicio');

  readonly toggleMenu = output<void>();
  readonly demoConfig = DEMO_CONFIG;
}
