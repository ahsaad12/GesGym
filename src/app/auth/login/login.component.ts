import { Component, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html', // ✅ this must match your HTML file
  styleUrls: ['./login.component.scss']  // optional
})
export class LoginComponent implements OnInit {
  form!: FormGroup;
  loading = false;
  error: string = '';

  constructor(private fb: FormBuilder, private auth: AuthService, private router: Router) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });
    console.log("in login");
  }

  onSubmit() {
    if (this.form.invalid) return;

    this.loading = true;
    const { email, password } = this.form.value;
    this.auth.login(email, password).subscribe(success => {
      this.loading = false;
      if (success) {
        this.router.navigate(['/dashboard']);
      } else {
        this.error = 'Invalid credentials';
      }
    });
  }
}
