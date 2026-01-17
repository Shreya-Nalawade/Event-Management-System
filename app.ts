import { ChangeDetectionStrategy, Component, computed, signal, OnInit, effect, Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpClientModule } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

// --- Configuration & Constants ---
const API_BASE_URL = 'http://localhost:3000'; // Change this if your server port is different

// --- Data Interfaces ---
interface User {
  id: number;
  email: string;
}

interface Event {
  id: number;
  title: string;
  description: string;
  address: string;
  date: string;
  image: string;
  user_id: number;
}

interface AuthResponse {
  message: string;
  token: string;
  user: User;
}

// --- Utility Service: Authentication ---

@Injectable({ providedIn: 'root' })
export class AppAuthService {
  private readonly TOKEN_KEY = 'event_auth_token';
  private readonly USER_KEY = 'event_user';
  
  // Signals for reactive state management
  public token = signal<string | null>(localStorage.getItem(this.TOKEN_KEY));
  public user = signal<User | null>(this.loadUser());

  // Computed signal for authentication status
  public isAuthenticated = computed(() => !!this.token());

  private http = inject(HttpClient);

  private loadUser(): User | null {
    try {
      const userString = localStorage.getItem(this.USER_KEY);
      return userString ? JSON.parse(userString) : null;
    } catch {
      return null;
    }
  }

  saveAuth(token: string, user: User) {
    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    this.token.set(token);
    this.user.set(user);
  }

  logout() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.token.set(null);
    this.user.set(null);
  }

  getToken() {
    return this.token();
  }

  getUserId() {
    return this.user()?.id;
  }

  getHeaders() {
    const token = this.getToken();
    if (!token) {
        return new HttpHeaders({ 'Accept': 'application/json' });
    }
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/json'
    });
  }

  signup(email: string, password: string) {
    return this.http.post<AuthResponse>(`${API_BASE_URL}/users/signup`, { email, password });
  }

  login(email: string, password: string) {
    return this.http.post<AuthResponse>(`${API_BASE_URL}/users/login`, { email, password });
  }
}


// --- Main Service: Event Management ---

@Injectable({ providedIn: 'root' })
export class AppEventService {
  private http = inject(HttpClient);
  private authService = inject(AppAuthService);

  getAllEvents() {
    return this.http.get<Event[]>(`${API_BASE_URL}/events`);
  }

  getEventById(id: number) {
    return this.http.get<Event>(`${API_BASE_URL}/events/${id}`);
  }

  createEvent(formData: FormData) {
    const headers = this.authService.getHeaders();
    return this.http.post<Event>(`${API_BASE_URL}/events/`, formData, { headers });
  }

  editEvent(id: number, formData: FormData) {
    const headers = this.authService.getHeaders();
    return this.http.put<Event>(`${API_BASE_URL}/events/${id}`, formData, { headers });
  }

  deleteEvent(id: number) {
    const headers = this.authService.getHeaders();
    return this.http.delete(`${API_BASE_URL}/events/${id}`, { headers });
  }

  registerForEvent(id: number) {
    const headers = this.authService.getHeaders();
    return this.http.post(`${API_BASE_URL}/events/${id}/register`, {}, { headers });
  }

  unregisterFromEvent(id: number) {
    const headers = this.authService.getHeaders();
    return this.http.delete(`${API_BASE_URL}/events/${id}/unregister`, { headers });
  }
}

// --- Component: Authentication (Login/Signup) ---

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="max-w-md mx-auto p-6 bg-white shadow-xl rounded-lg mt-10">
      <h2 class="text-3xl font-bold mb-6 text-center text-indigo-700">{{ isLoginMode ? 'Login' : 'Sign Up' }}</h2>
      
      <form (ngSubmit)="onSubmit()">
        <div class="mb-4">
          <label for="email" class="block text-sm font-medium text-gray-700">Email Address</label>
          <input 
            id="email" 
            name="email" 
            type="email" 
            [(ngModel)]="email" 
            required 
            class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
            placeholder="you@organization.com">
        </div>

        <div class="mb-6">
          <label for="password" class="block text-sm font-medium text-gray-700">Password</label>
          <input 
            id="password" 
            name="password" 
            type="password" 
            [(ngModel)]="password" 
            required 
            minlength="6"
            class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
            placeholder="Minimum 6 characters">
        </div>

        <div *ngIf="errorMessage" class="mb-4 p-3 text-sm text-red-700 bg-red-100 rounded-md">
          {{ errorMessage }}
        </div>
        
        <button 
          type="submit" 
          [disabled]="isLoading"
          class="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 transition duration-150">
          <span *ngIf="!isLoading">{{ isLoginMode ? 'Login' : 'Sign Up' }}</span>
          <span *ngIf="isLoading" class="flex items-center">
            <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Processing...
          </span>
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-gray-600">
        {{ isLoginMode ? 'Need an account?' : 'Already have an account?' }}
        <button 
          (click)="isLoginMode = !isLoginMode; errorMessage = '';" 
          type="button" 
          class="font-medium text-indigo-600 hover:text-indigo-500 transition duration-150">
          {{ isLoginMode ? 'Sign Up' : 'Login' }}
        </button>
      </p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthComponent {
  isLoginMode = true;
  email = '';
  password = '';
  isLoading = false;
  errorMessage: string | null = null;

  private authService = inject(AppAuthService);
  
  // Note: App component is needed for navigation but is defined later. 
  // We cannot inject App here without circular dependency unless we define it first, 
  // but AuthComponent doesn't need App, only App needs AuthComponent.
  
  constructor() {
    effect(() => {
      if (this.authService.isAuthenticated()) {
        console.log('Authentication successful. Token:', this.authService.getToken());
      }
    });
  }

  onSubmit() {
    this.isLoading = true;
    this.errorMessage = null;

    const authObservable = this.isLoginMode
      ? this.authService.login(this.email, this.password)
      : this.authService.signup(this.email, this.password);

    authObservable.subscribe({
      next: (res: AuthResponse) => {
        this.authService.saveAuth(res.token, res.user);
        this.isLoading = false;
      },
      error: (err) => {
        this.errorMessage = err.error?.error || err.error?.message || 'Authentication failed. Please try again.';
        this.isLoading = false;
      }
    });
  }
}


// --- Component: Event Form (Create/Edit) ---

@Component({
  selector: 'app-event-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="max-w-4xl mx-auto p-8 bg-white shadow-2xl rounded-xl mt-10">
      <h2 class="text-3xl font-bold mb-8 text-center text-green-700">
        {{ eventId ? 'Edit Event' : 'Create New Event' }}
      </h2>

      <form (ngSubmit)="onSubmit()">
        
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <!-- Title -->
          <div class="col-span-1">
            <label for="title" class="block text-sm font-medium text-gray-700">Event Title</label>
            <input 
              id="title" 
              name="title" 
              type="text" 
              [(ngModel)]="eventData.title" 
              required 
              class="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500">
          </div>

          <!-- Date -->
          <div class="col-span-1">
            <label for="date" class="block text-sm font-medium text-gray-700">Date</label>
            <input 
              id="date" 
              name="date" 
              type="datetime-local" 
              [(ngModel)]="eventData.date" 
              required 
              class="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500">
          </div>
        </div>

        <!-- Address -->
        <div class="mt-6">
          <label for="address" class="block text-sm font-medium text-gray-700">Address / Location</label>
          <input 
            id="address" 
            name="address" 
            type="text" 
            [(ngModel)]="eventData.address" 
            required 
            class="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500">
        </div>

        <!-- Description -->
        <div class="mt-6">
          <label for="description" class="block text-sm font-medium text-gray-700">Description</label>
          <textarea 
            id="description" 
            name="description" 
            rows="4" 
            [(ngModel)]="eventData.description" 
            required 
            class="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500"></textarea>
        </div>

        <!-- Image Upload -->
        <div class="mt-6">
          <label for="image" class="block text-sm font-medium text-gray-700">Event Image</label>
          <input 
            id="image" 
            name="image" 
            type="file" 
            (change)="onFileSelected($event)" 
            [required]="!eventId"
            class="mt-1 block w-full text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100">
          
          <div *ngIf="imagePreview" class="mt-4 p-2 border border-gray-200 rounded-lg">
            <p class="text-xs text-gray-500 mb-2">{{ eventId ? 'Current Image Preview:' : 'New Image Preview:' }}</p>
            <img [src]="imagePreview" alt="Image Preview" class="max-h-48 w-full object-cover rounded-md">
          </div>
        </div>

        <div *ngIf="errorMessage" class="mt-6 p-3 text-sm text-red-700 bg-red-100 rounded-md">
          {{ errorMessage }}
        </div>
        <div *ngIf="successMessage" class="mt-6 p-3 text-sm text-green-700 bg-green-100 rounded-md">
          {{ successMessage }}
        </div>

        <!-- Submit Button -->
        <div class="mt-8 flex justify-end space-x-4">
          <button 
            type="button"
            (click)="app.navigate('list')"
            class="px-4 py-2 text-sm font-medium rounded-lg text-gray-700 bg-gray-100 hover:bg-gray-200 transition duration-150">
            Cancel
          </button>
          <button 
            type="submit" 
            [disabled]="isLoading"
            class="px-6 py-2 flex items-center justify-center border border-transparent rounded-lg shadow-md text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 transition duration-150">
            <span *ngIf="!isLoading">{{ eventId ? 'Update Event' : 'Create Event' }}</span>
            <span *ngIf="isLoading" class="flex items-center">
              <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Saving...
            </span>
          </button>
        </div>
      </form>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventFormComponent implements OnInit {
  // We must inject App, which is defined later. TypeScript handles this fine, 
  // but Angular must be sure the type exists.
  app = inject(App);

  eventId: number | null = this.app.currentView()?.id || null;
  
  eventData = {
    title: '',
    description: '',
    address: '',
    date: '', // Will be ISO format for datetime-local
  };
  selectedFile: File | null = null;
  imagePreview: string | null = null;
  
  isLoading = false;
  errorMessage: string | null = null;
  successMessage: string | null = null;

  private eventService = inject(AppEventService);

  ngOnInit() {
    if (this.eventId) {
      this.loadEventData(this.eventId);
    }
  }

  loadEventData(id: number) {
    this.isLoading = true;
    this.eventService.getEventById(id).subscribe({
      next: (event) => {
        this.eventData.title = event.title;
        this.eventData.description = event.description;
        this.eventData.address = event.address;
        // Format date string for datetime-local input (YYYY-MM-DDTHH:mm)
        this.eventData.date = new Date(event.date).toISOString().substring(0, 16);
        this.imagePreview = `${API_BASE_URL}/images/${event.image}`; // Assuming your static folder is 'public/images'
        this.isLoading = false;
      },
      error: (err) => {
        this.errorMessage = 'Failed to load event details.';
        this.isLoading = false;
        console.error(err);
      }
    });
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedFile = input.files[0];
      
      // Create a URL for previewing the selected image
      const reader = new FileReader();
      reader.onload = e => this.imagePreview = reader.result as string;
      reader.readAsDataURL(this.selectedFile);
    }
  }

  onSubmit() {
    this.isLoading = true;
    this.errorMessage = null;
    this.successMessage = null;

    if (!this.eventData.title || !this.eventData.description || !this.eventData.address || !this.eventData.date || (!this.selectedFile && !this.eventId)) {
        this.errorMessage = 'Please fill in all fields and select an image.';
        this.isLoading = false;
        return;
    }

    const formData = new FormData();
    formData.append('title', this.eventData.title);
    formData.append('description', this.eventData.description);
    formData.append('address', this.eventData.address);
    formData.append('date', this.eventData.date);
    
    // Only append image if a new one is selected
    if (this.selectedFile) {
      formData.append('image', this.selectedFile, this.selectedFile.name);
    }
    
    const submitObservable = this.eventId
      ? this.eventService.editEvent(this.eventId, formData)
      : this.eventService.createEvent(formData);

    submitObservable.subscribe({
      next: () => {
        this.successMessage = this.eventId ? 'Event updated successfully!' : 'Event created successfully!';
        this.isLoading = false;
        setTimeout(() => this.app.navigate('list'), 1500);
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'An error occurred while saving the event.';
        this.isLoading = false;
        console.error(err);
      }
    });
  }
}


// --- Component: Event List ---

@Component({
  selector: 'app-event-list',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
      <div class="flex justify-between items-center mb-8">
        <h2 class="text-3xl font-extrabold text-gray-900">Upcoming Events</h2>
        <button 
          *ngIf="authService.isAuthenticated()"
          (click)="app.navigate('create')"
          class="flex items-center space-x-2 px-4 py-2 text-sm font-medium rounded-full text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg transition duration-150">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clip-rule="evenodd" />
          </svg>
          <span>Create Event</span>
        </button>
      </div>

      <div *ngIf="isLoading" class="text-center py-12">
        <div class="flex justify-center items-center">
          <svg class="animate-spin h-8 w-8 text-indigo-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span class="ml-3 text-lg text-gray-600">Loading events...</span>
        </div>
      </div>

      <div *ngIf="errorMessage" class="p-4 text-sm text-red-700 bg-red-100 rounded-lg mb-6">
        {{ errorMessage }}
      </div>
      
      <div *ngIf="!isLoading && events().length === 0" class="text-center py-12 border-2 border-dashed border-gray-300 rounded-xl">
        <p class="text-xl text-gray-500">No events have been created yet. Be the first to host one!</p>
      </div>
      
      <div *ngIf="statusMessage" class="p-4 text-sm text-green-700 bg-green-100 rounded-lg mb-6">
        {{ statusMessage }}
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        @for (event of events(); track event.id) {
          <div class="bg-white rounded-xl shadow-xl overflow-hidden transform hover:scale-[1.02] transition duration-300">
            <img class="w-full h-48 object-cover" 
                 [src]="getImageUrl(event.image)" 
                 alt="{{ event.title }}"
                 onerror="this.onerror=null;this.src='https://placehold.co/600x400/E0E0E0/333333?text=Event+Image';"
            >
            <div class="p-6">
              <div class="flex justify-between items-start">
                <h3 class="text-xl font-bold text-gray-900 line-clamp-2">{{ event.title }}</h3>
                <div class="flex-shrink-0 ml-4">
                  <!-- Edit/Delete buttons for owner -->
                  <div *ngIf="event.user_id === authService.getUserId()">
                    <button 
                      (click)="app.navigate('edit', event.id)"
                      title="Edit Event"
                      class="p-2 text-blue-600 hover:text-blue-800 transition duration-150">
                      <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zm-5.228 5.228a1 1 0 00-.284.582l-1.42 5.679a.5.5 0 00.612.612l5.679-1.42a1 1 0 00.582-.284l.793-.793-2.828-2.828-.793-.793z" />
                      </svg>
                    </button>
                    <button 
                      (click)="triggerDeleteModal(event.id)"
                      title="Delete Event"
                      class="p-2 text-red-600 hover:text-red-800 transition duration-150 ml-2">
                      <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 10-2 0v6a1 1 0 102 0V8z" clip-rule="evenodd" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>

              <p class="text-sm text-indigo-600 font-semibold mt-1">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 inline mr-1" viewBox="0 0 20 20" fill="currentColor">
                  <path fill-rule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clip-rule="evenodd" />
                </svg>
                {{ formatDateTime(event.date) }}
              </p>
              
              <p class="text-sm text-gray-500 mt-2 line-clamp-3">{{ event.description }}</p>
              
              <div class="mt-4 flex items-center text-sm text-gray-500">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-red-500 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fill-rule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clip-rule="evenodd" />
                </svg>
                {{ event.address }}
              </div>

              <div class="mt-6">
                <!-- Registration Button (Placeholder for now, actual implementation needs backend support for checking registration) -->
                <button 
                  *ngIf="authService.isAuthenticated() && event.user_id !== authService.getUserId()"
                  (click)="registerForEvent(event.id)"
                  class="w-full px-4 py-2 text-sm font-medium rounded-lg text-white bg-green-500 hover:bg-green-600 shadow-md transition duration-150">
                  Register
                </button>
                <button 
                  *ngIf="!authService.isAuthenticated()"
                  (click)="app.navigate('auth')"
                  class="w-full px-4 py-2 text-sm font-medium rounded-lg text-white bg-gray-500 hover:bg-gray-600 shadow-md transition duration-150">
                  Login to Register
                </button>
                <div *ngIf="event.user_id === authService.getUserId()" class="text-center text-sm text-indigo-500 p-2 bg-indigo-50 rounded-lg">
                  You are the host of this event.
                </div>
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventListComponent implements OnInit {
  app = inject(App);
  authService = inject(AppAuthService);
  
  events = signal<Event[]>([]);
  isLoading = true;
  errorMessage: string | null = null;
  statusMessage: string | null = null;

  private eventService = inject(AppEventService);

  ngOnInit() {
    this.fetchEvents();
  }

  fetchEvents() {
    this.isLoading = true;
    this.errorMessage = null;
    this.statusMessage = null; 
    this.eventService.getAllEvents().subscribe({
      next: (data) => {
        this.events.set(data);
        this.isLoading = false;
      },
      error: (err) => {
        this.errorMessage = 'Failed to load events. Is the backend running?';
        this.isLoading = false;
        console.error(err);
      }
    });
  }

  getImageUrl(imageFileName: string): string {
    return `${API_BASE_URL}/images/${imageFileName}`;
  }
  
  formatDateTime(dateString: string): string {
    const options: Intl.DateTimeFormatOptions = { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric', 
        hour: '2-digit', 
        minute: '2-digit' 
    };
    return new Date(dateString).toLocaleTimeString('en-US', options);
  }

  // Uses the root App component to trigger the custom modal
  triggerDeleteModal(id: number) {
    this.app.openDeleteModal(id, this);
  }
  
  // Method called by the App component after confirmation
  deleteEventConfirmed(id: number) {
    this.eventService.deleteEvent(id).subscribe({
      next: () => {
        this.events.update(currentEvents => currentEvents.filter(e => e.id !== id));
        this.statusMessage = 'Event deleted successfully.';
        setTimeout(() => this.statusMessage = null, 3000);
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Failed to delete event.';
        console.error(err);
        setTimeout(() => this.errorMessage = null, 5000);
      }
    });
  }

  registerForEvent(id: number) {
    this.eventService.registerForEvent(id).subscribe({
      next: () => {
        this.statusMessage = 'Successfully registered for the event!';
        setTimeout(() => this.statusMessage = null, 3000);
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Failed to register. You might be already registered.';
        console.error(err);
        setTimeout(() => this.errorMessage = null, 5000);
      }
    });
  }
}

// --- Main Application Component (Defined last to ensure dependencies are loaded) ---

@Component({
  selector: 'app-root',
  standalone: true,
  // All components and required modules are explicitly imported here.
  imports: [CommonModule, EventListComponent, AuthComponent, EventFormComponent, HttpClientModule], 
  template: `
    <div class="min-h-screen bg-gray-50 font-sans antialiased">
      <!-- Navbar -->
      <nav class="bg-white shadow-md">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex justify-between items-center h-16">
            <button (click)="navigate('list')" class="text-2xl font-extrabold text-indigo-600 hover:text-indigo-800 transition duration-150">
              OrgEvent Hub
            </button>
            <div class="flex items-center space-x-4">
              <button 
                (click)="navigate('list')" 
                class="text-gray-600 hover:text-indigo-600 px-3 py-2 rounded-md text-sm font-medium transition duration-150"
                [class.text-indigo-600]="currentView().name === 'list'">
                Events
              </button>
              
              @if (authService.isAuthenticated()) {
                <span class="text-sm font-medium text-gray-700 hidden sm:block">
                  Welcome, {{ authService.user()?.email }}
                </span>
                <button 
                  (click)="authService.logout()"
                  class="px-3 py-1.5 border border-transparent text-sm font-medium rounded-md text-white bg-red-500 hover:bg-red-600 transition duration-150">
                  Logout
                </button>
              } @else {
                <button 
                  (click)="navigate('auth')"
                  class="px-3 py-1.5 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 transition duration-150">
                  Login / Signup
                </button>
              }
            </div>
          </div>
        </div>
      </nav>

      <!-- Main Content Area -->
      <main>
        @switch (currentView().name) {
          @case ('list') {
            <app-event-list />
          }
          @case ('auth') {
            <app-auth />
          }
          @case ('create') {
            @if (authService.isAuthenticated()) {
              <app-event-form />
            } @else {
              <div class="text-center mt-20 p-8 text-red-700 bg-red-100 rounded-lg max-w-lg mx-auto shadow-lg">
                <p class="font-bold text-xl mb-4">Access Denied</p>
                <p>You must be logged in to create events.</p>
                <button 
                  (click)="navigate('auth')" 
                  class="mt-4 px-4 py-2 text-sm font-medium rounded-lg text-white bg-red-500 hover:bg-red-600 transition duration-150">
                  Go to Login
                </button>
              </div>
            }
          }
          @case ('edit') {
            @if (authService.isAuthenticated()) {
              <app-event-form />
            } @else {
              <div class="text-center mt-20 p-8 text-red-700 bg-red-100 rounded-lg max-w-lg mx-auto shadow-lg">
                <p class="font-bold text-xl mb-4">Access Denied</p>
                <p>You must be logged in to edit events.</p>
                <button 
                  (click)="navigate('auth')" 
                  class="mt-4 px-4 py-2 text-sm font-medium rounded-lg text-white bg-red-500 hover:bg-red-600 transition duration-150">
                  Go to Login
                </button>
              </div>
            }
          }
          @default {
            <div class="text-center p-12 text-gray-500">Page not found.</div>
          }
        }
      </main>
      
      <!-- Custom Delete Confirmation Modal -->
      <div *ngIf="deleteModalEventId()" class="fixed inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center p-4 z-50 transition-opacity duration-300">
        <div class="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm">
          <h3 class="text-xl font-bold text-red-600 mb-4">Confirm Deletion</h3>
          <p class="text-gray-700 mb-6">Are you sure you want to delete this event?</p>
          <div class="flex justify-end space-x-3">
            <button 
              (click)="cancelDelete()"
              class="px-4 py-2 text-sm font-medium rounded-lg text-gray-700 bg-gray-100 hover:bg-gray-200 transition duration-150">
              Cancel
            </button>
            <button 
              (click)="confirmDelete()"
              class="px-4 py-2 text-sm font-medium rounded-lg text-white bg-red-600 hover:bg-red-700 transition duration-150">
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      /* Set Inter font */
      :host {
        font-family: 'Inter', sans-serif;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  // Use 'inject' within the class definition or constructor for services
  authService = inject(AppAuthService);

  // Simple state for managing application views/routing
  currentView = signal<{ name: 'list' | 'auth' | 'create' | 'edit', id: number | null }>({ name: 'list', id: null });
  
  // State for the delete confirmation modal
  deleteModalEventId = signal<number | null>(null);

  // Reference to the list component to trigger data refresh/deletion
  private eventListRef: EventListComponent | null = null;
  
  constructor() {
    effect(() => {
      if (this.authService.isAuthenticated() && this.currentView().name === 'auth') {
        this.navigate('list');
      } else if (!this.authService.isAuthenticated() && (this.currentView().name === 'create' || this.currentView().name === 'edit')) {
        this.navigate('list');
      }
    });
  }

  // Exposed navigation function
  navigate(view: 'list' | 'auth' | 'create' | 'edit', id: number | null = null) {
    this.currentView.set({ name: view, id: id });
  }

  // Methods for Delete Modal management
  openDeleteModal(eventId: number, listComponent: EventListComponent) {
    this.deleteModalEventId.set(eventId);
    this.eventListRef = listComponent; // Store reference to the component instance
  }

  cancelDelete() {
    this.deleteModalEventId.set(null);
    this.eventListRef = null;
  }

  confirmDelete() {
    const idToDelete = this.deleteModalEventId();
    if (idToDelete && this.eventListRef) {
      // Delegate the actual deletion logic to the list component
      this.eventListRef.deleteEventConfirmed(idToDelete);
    }
    this.cancelDelete();
  }
}