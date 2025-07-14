import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { catchError, map, switchMap } from 'rxjs/operators';
import { SearchService, SearchFilters, SearchResult } from './search.service';

export interface Agent {
  id: string;
  name: string;
  description: string;
  welcomeMessage?: string;
  imageUuid?: string;
  urlNavigation?: boolean;
  lastUseTimestamp?: string;
  type: 'ASSISTANT' | 'MARKETPLACE';
  assistantSettings?: any;
  aiModel?: {
    name: string;
  };
  costMessage?: string;
  costIncludedK?: string;
  costExtraK?: string;
  capabilities?: any[];
  marketplaceId?: string;
}

export interface AgentsResponse {
  total: number;
  items: Agent[];
}

@Injectable({
  providedIn: 'root'
})
export class AgentsService {
  
  constructor(
    private http: HttpClient,
    private searchService: SearchService
  ) {}

  getAgents(): Observable<Agent[]> {
    return this.http.get<AgentsResponse>('/data/agents.json').pipe(
      map(response => response.items || []),
      catchError(error => {
        console.error('Error loading agents:', error);
        return of([]);
      })
    );
  }

  getAgentById(id: string): Observable<Agent | undefined> {
    return this.getAgents().pipe(
      map(agents => agents.find(agent => agent.id === id))
    );
  }

  getAgentsByType(type: 'ASSISTANT' | 'MARKETPLACE'): Observable<Agent[]> {
    return this.getAgents().pipe(
      map(agents => agents.filter(agent => agent.type === type))
    );
  }

  getRecentlyUsedAgents(limit: number = 5): Observable<Agent[]> {
    return this.getAgents().pipe(
      map(agents => 
        agents
          .filter(agent => agent.lastUseTimestamp)
          .sort((a, b) => 
            new Date(b.lastUseTimestamp!).getTime() - new Date(a.lastUseTimestamp!).getTime()
          )
          .slice(0, limit)
      )
    );
  }

  searchAgents(
    filters: SearchFilters = {},
    page: number = 1,
    pageSize: number = 20
  ): Observable<SearchResult> {
    return this.getAgents().pipe(
      switchMap(agents => 
        this.searchService.searchAgents(agents, filters, page, pageSize)
      )
    );
  }

  getAvailableAiModels(): Observable<string[]> {
    return this.getAgents().pipe(
      map(agents => this.searchService.getAvailableAiModels(agents))
    );
  }

  getSearchSuggestions(query: string): Observable<string[]> {
    return this.getAgents().pipe(
      map(agents => this.searchService.getSearchSuggestions(agents, query))
    );
  }

  getPopularSearches(): Observable<string[]> {
    return this.searchService.getPopularSearches();
  }

  getTrendingTopics(): Observable<string[]> {
    return this.searchService.getTrendingTopics();
  }

  getFilteredAgents(
    filter: string = 'all',
    page: number = 1,
    pageSize: number = 20
  ): Observable<SearchResult> {
    console.log(`🔄 Server-side filtering: ${filter}, page: ${page}`);
    
    return this.getAgents().pipe(
      map(agents => {
        let filteredAgents = [...agents];

        // Apply type filter
        if (filter !== 'all') {
          if (filter === 'recent') {
            // Filter by recent usage
            filteredAgents = filteredAgents
              .filter(agent => agent.lastUseTimestamp)
              .sort((a, b) => 
                new Date(b.lastUseTimestamp!).getTime() - new Date(a.lastUseTimestamp!).getTime()
              );
          } else {
            // Filter by type (ASSISTANT, MARKETPLACE)
            filteredAgents = filteredAgents.filter(agent => agent.type === filter);
          }
        }

        // Calculate pagination
        const total = filteredAgents.length;
        const totalPages = Math.ceil(total / pageSize);
        const startIndex = (page - 1) * pageSize;
        const endIndex = startIndex + pageSize;
        const paginatedAgents = filteredAgents.slice(startIndex, endIndex);

        console.log(`📊 Filtered results: ${total} agents found, showing page ${page}/${totalPages}`);

        return {
          agents: paginatedAgents,
          total,
          page,
          pageSize,
          totalPages
        };
      })
    );
  }
}
