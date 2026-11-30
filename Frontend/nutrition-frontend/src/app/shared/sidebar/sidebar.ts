
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideAngularModule,
  Leaf,
  LayoutDashboard,
  ClipboardList,
  Utensils,
  HeartPulse,
  UserRound
} from 'lucide-angular';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    LucideAngularModule
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css'
})
export class Sidebar {

  readonly Leaf = Leaf;
  readonly LayoutDashboard = LayoutDashboard;
  readonly ClipboardList = ClipboardList;
  readonly Utensils = Utensils;
  readonly HeartPulse = HeartPulse;
  readonly UserRound = UserRound;

}
