import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module'; // 👈 Add this
import { LoginComponent } from './auth/login/login.component';

@NgModule({
  declarations: [AppComponent,LoginComponent  ],
  imports: [BrowserModule, AppRoutingModule], // 👈 And this
  providers: [],
  bootstrap: [AppComponent],
})
export class AppModule {}
