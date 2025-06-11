import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet,CommonModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'GesGym';
  showHeader = true;

  constructor(private router: Router) {
    console.log("router Url :",router.url);
    this.router.events.subscribe(() => {
      // Hide header on auth/login
      this.showHeader = !this.router.url.includes('/');
     
    });
  }
}
