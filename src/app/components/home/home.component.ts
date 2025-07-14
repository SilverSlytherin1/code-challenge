import { Component, OnDestroy, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService, User } from '../../services/auth.service';
import { AgentsService, Agent } from '../../services/agents.service';
import { SearchService, SearchFilters, SearchResult } from '../../services/search.service';
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatMenuModule } from '@angular/material/menu';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { AgentCreationModalComponent } from '../agent-creation-modal/agent-creation-modal.component';
import { WizardFormComponent } from '../wizard-form/wizard-form.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatMenuModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatAutocompleteModule,
    MatPaginatorModule,
    MatDialogModule
  ],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnDestroy {
  protected readonly currentUser = signal<User | null>(null);
  protected readonly sidenavOpened = signal(true);
  protected readonly sidenavMode = signal<'over' | 'side'>('side');
  protected readonly selectedFilter = signal<string>('all');
  protected readonly agents = signal<Agent[]>([]);
  protected readonly loadingAgents = signal(false);
  
  // Search-related signals
  protected readonly searchQuery = signal<string>('');
  protected readonly searchFilters = signal<SearchFilters>({});
  protected readonly searchResults = signal<SearchResult | null>(null);
  protected readonly filteredResults = signal<SearchResult | null>(null);
  protected readonly searchSuggestions = signal<string[]>([]);
  protected readonly availableAiModels = signal<string[]>([]);
  protected readonly isSearching = signal(false);
  protected readonly currentPage = signal(1);
  protected readonly pageSize = signal(12);
  
  private readonly destroy$ = new Subject<void>();
  private readonly searchSubject$ = new Subject<string>();

  constructor(
    private authService: AuthService,
    private agentsService: AgentsService,
    private searchService: SearchService,
    private router: Router,
    private dialog: MatDialog
  ) {
    // Subscribe to current user changes
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser.set(user);
      });

    // Handle responsive behavior
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
    
    // Load agents on initialization
    this.loadAgents();

    // Setup search debouncing
    this.searchSubject$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(query => {
      this.performSearch();
      if (query.length >= 2) {
        this.loadSearchSuggestions(query);
      } else {
        this.searchSuggestions.set([]);
      }
    });

    // Load available AI models
    this.loadAvailableAiModels();
  }

  // Computed property for filtered agents (server-side filtering)
  filteredAgents = computed(() => {
    const searchResults = this.searchResults();
    const filteredResults = this.filteredResults();
    
    if (searchResults) {
      // When there's a search, use search results
      return searchResults.agents;
    } else if (filteredResults) {
      // When there's basic filtering (no search), use filtered results
      return filteredResults.agents;
    }
    
    // Fallback to empty array to force server-side loading
    return [];
  });

  // Computed property for total count and pagination info
  totalAgents = computed(() => {
    const searchResults = this.searchResults();
    const filteredResults = this.filteredResults();
    
    if (searchResults) {
      return searchResults.total;
    } else if (filteredResults) {
      return filteredResults.total;
    }
    
    return 0;
  });

  totalPages = computed(() => {
    const searchResults = this.searchResults();
    const filteredResults = this.filteredResults();
    
    if (searchResults) {
      return searchResults.totalPages;
    } else if (filteredResults) {
      return filteredResults.totalPages;
    }
    
    return 0;
  });

  private updateFilteredAgents(): void {
    const filter = this.selectedFilter();
    const page = this.currentPage();
    const pageSize = this.pageSize();
    
    console.log(`🔄 Updating filtered agents: ${filter}`);
    this.isSearching.set(true);
    
    this.agentsService.getFilteredAgents(filter, page, pageSize)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (results) => {
          this.filteredResults.set(results);
          this.isSearching.set(false);
        },
        error: (error) => {
          console.error('Error filtering agents:', error);
          this.isSearching.set(false);
        }
      });
  }

  private handleResize(): void {
    if (window.innerWidth < 768) {
      this.sidenavMode.set('over');
      this.sidenavOpened.set(false);
    } else {
      this.sidenavMode.set('side');
      this.sidenavOpened.set(true);
    }
  }

  toggleSidebar(): void {
    this.sidenavOpened.set(!this.sidenavOpened());
  }

  filterAgents(filter: string): void {
    this.selectedFilter.set(filter);
    this.currentPage.set(1); // Reset to first page
    this.searchResults.set(null); // Clear search results
    this.updateFilteredAgents();
    
    // Close sidebar on mobile after selection
    if (window.innerWidth < 768) {
      this.sidenavOpened.set(false);
    }
  }

  getFilterLabel(): string {
    switch (this.selectedFilter()) {
      case 'ASSISTANT':
        return 'assistenti';
      case 'MARKETPLACE':
        return 'marketplace';
      case 'recent':
        return 'recenti';
      default:
        return 'disponibili';
    }
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  loadAgents(): void {
    this.loadingAgents.set(true);
    this.agentsService.getAgents()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (agents) => {
          this.agents.set(agents);
          this.updateFilteredAgents();
          this.loadingAgents.set(false);
        },
        error: (error) => {
          console.error('Error loading agents:', error);
          this.loadingAgents.set(false);
        }
      });
  }

  trackAgent(index: number, agent: Agent): string {
    return agent.id;
  }

  selectAgent(agent: Agent): void {
    console.log('Selected agent:', agent);
    // Here you could navigate to agent details or open a detailed view
  }

  openAgent(agent: Agent, event: Event): void {
    event.stopPropagation();
    console.log('Opening agent:', agent);
    // Here you could navigate to a chat page or open a dialog
  }

  editAgent(agent: Agent): void {
    console.log('Editing agent:', agent);
    // Here you could navigate to an edit page or open a dialog
  }

  duplicateAgent(agent: Agent): void {
    console.log('Duplicating agent:', agent);
    // Here you could duplicate the agent
  }

  deleteAgent(agent: Agent): void {
    console.log('Deleting agent:', agent);
    // Here you could show a confirmation dialog and delete the agent
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('it-IT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  onSearchQueryChange(query: string): void {
    this.searchQuery.set(query);
    this.searchSubject$.next(query);
  }

  onFilterChange(filterType: keyof SearchFilters, value: any): void {
    const currentFilters = this.searchFilters();
    const newFilters = { ...currentFilters, [filterType]: value };
    this.searchFilters.set(newFilters);
    this.currentPage.set(1); // Reset to first page
    this.performSearch();
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    
    // Check if we're in search mode or filter mode
    const query = this.searchQuery();
    const filters = this.searchFilters();
    
    if (query.trim() || this.hasActiveFilters(filters)) {
      this.performSearch();
    } else {
      this.updateFilteredAgents();
    }
  }

  clearSearch(): void {
    this.searchQuery.set('');
    this.searchFilters.set({});
    this.searchResults.set(null);
    this.searchSuggestions.set([]);
    this.currentPage.set(1);
    this.updateFilteredAgents(); // Go back to server-side filtering
  }

  private performSearch(): void {
    const query = this.searchQuery();
    const filters = this.searchFilters();
    const page = this.currentPage();
    const pageSize = this.pageSize();

    // If no search query and no filters, use server-side filtering
    if (!query.trim() && !this.hasActiveFilters(filters)) {
      this.searchResults.set(null);
      this.updateFilteredAgents();
      return;
    }

    this.isSearching.set(true);
    this.filteredResults.set(null); // Clear filtered results when searching
    
    const searchFilters: SearchFilters = {
      ...filters,
      query: query.trim() || undefined,
      type: this.selectedFilter() !== 'all' ? this.selectedFilter() as any : undefined
    };

    this.agentsService.searchAgents(searchFilters, page, pageSize)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (results) => {
          this.searchResults.set(results);
          this.isSearching.set(false);
        },
        error: (error) => {
          console.error('Search error:', error);
          this.isSearching.set(false);
        }
      });
  }

  private hasActiveFilters(filters: SearchFilters): boolean {
    return !!(filters.aiModel || filters.hasUrlNavigation !== undefined || filters.sortBy);
  }

  private loadSearchSuggestions(query: string): void {
    this.agentsService.getSearchSuggestions(query)
      .pipe(takeUntil(this.destroy$))
      .subscribe(suggestions => {
        this.searchSuggestions.set(suggestions);
      });
  }

  private loadAvailableAiModels(): void {
    this.agentsService.getAvailableAiModels()
      .pipe(takeUntil(this.destroy$))
      .subscribe(models => {
        this.availableAiModels.set(models);
      });
  }

  openAgentCreationModal(): void {
    const dialogRef = this.dialog.open(AgentCreationModalComponent, {
      width: '900px',
      maxWidth: '90vw',
      maxHeight: '90vh',
      disableClose: false,
      data: {}
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && result.action === 'wizard') {
        this.openWizardForm(result.wizard);
      }
    });
  }

  private openWizardForm(wizard: any): void {
    const dialogRef = this.dialog.open(WizardFormComponent, {
      width: '1200px',
      maxWidth: '95vw',
      maxHeight: '95vh',
      disableClose: true,
      data: { wizard }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && result.success) {
        // Reload agents after successful creation
        this.loadAgents();
        console.log('Agent created successfully:', result.result);
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    window.removeEventListener('resize', () => this.handleResize());
  }
}
