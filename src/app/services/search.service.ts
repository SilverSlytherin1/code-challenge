import { Injectable } from '@angular/core';
import { Observable, of, delay, map } from 'rxjs';
import { Agent } from './agents.service';

export interface SearchFilters {
  query?: string;
  type?: 'ASSISTANT' | 'MARKETPLACE' | 'all';
  aiModel?: string;
  hasUrlNavigation?: boolean;
  sortBy?: 'name' | 'lastUse' | 'cost' | 'relevance';
  sortOrder?: 'asc' | 'desc';
}

export interface SearchResult {
  agents: Agent[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

@Injectable({
  providedIn: 'root'
})
export class SearchService {
  
  constructor() {}

  searchAgents(
    agents: Agent[], 
    filters: SearchFilters = {}, 
    page: number = 1, 
    pageSize: number = 20
  ): Observable<SearchResult> {
    const cacheKey = this.getCacheKey(filters, page, pageSize);
    const cached = this.getFromCache(cacheKey);
    
    if (cached) {
      return of(cached).pipe(delay(50)); // Faster response for cached results
    }

    // Simulate server delay with occasional longer delays (like real servers)
    const baseDelay = 200;
    const randomDelay = Math.random() * 800;
    const occasionalSlowdown = Math.random() > 0.9 ? 2000 : 0; // 10% chance of slow response
    
    console.log(`🔍 Simulating server search with filters:`, filters, `page: ${page}`);
    
    return of(null).pipe(
      delay(baseDelay + randomDelay + occasionalSlowdown),
      map(() => {
        const result = this.performSearch(agents, filters, page, pageSize);
        this.setCache(cacheKey, result);
        this.logSearchAnalytics(filters, result.total);
        return result;
      })
    );
  }

  private performSearch(
    agents: Agent[], 
    filters: SearchFilters, 
    page: number, 
    pageSize: number
  ): SearchResult {
    let filteredAgents = [...agents];
    let relevanceScores = new Map<string, number>();

    // Apply text search with relevance scoring
    if (filters.query && filters.query.trim()) {
      const query = filters.query.toLowerCase().trim();
      const queryWords = query.split(/\s+/);
      
      filteredAgents = filteredAgents.filter(agent => {
        let score = 0;
        const agentText = [
          agent.name,
          agent.description,
          agent.aiModel?.name || '',
          agent.welcomeMessage || ''
        ].join(' ').toLowerCase();

        // Exact match in name gets highest score
        if (agent.name.toLowerCase().includes(query)) {
          score += query.length === agent.name.toLowerCase().length ? 100 : 50;
        }

        // Partial matches in different fields
        queryWords.forEach(word => {
          if (agent.name.toLowerCase().includes(word)) score += 30;
          if (agent.description.toLowerCase().includes(word)) score += 20;
          if (agent.aiModel?.name.toLowerCase().includes(word)) score += 15;
          if (agent.welcomeMessage?.toLowerCase().includes(word)) score += 10;
        });

        // Boost score for exact phrase matches
        if (agentText.includes(query)) score += 25;

        relevanceScores.set(agent.id, score);
        return score > 0;
      });
    } else {
      // No search query, give all agents a base relevance score
      filteredAgents.forEach(agent => {
        let score = 10;
        // Boost recently used agents
        if (agent.lastUseTimestamp) {
          const daysSinceUse = (Date.now() - new Date(agent.lastUseTimestamp).getTime()) / (1000 * 60 * 60 * 24);
          score += Math.max(0, 20 - daysSinceUse);
        }
        relevanceScores.set(agent.id, score);
      });
    }

    // Apply type filter
    if (filters.type && filters.type !== 'all') {
      filteredAgents = filteredAgents.filter(agent => agent.type === filters.type);
    }

    // Apply AI model filter
    if (filters.aiModel) {
      filteredAgents = filteredAgents.filter(agent => 
        agent.aiModel?.name === filters.aiModel
      );
    }

    // Apply URL navigation filter
    if (filters.hasUrlNavigation !== undefined) {
      filteredAgents = filteredAgents.filter(agent => 
        agent.urlNavigation === filters.hasUrlNavigation
      );
    }

    // Apply sorting (with relevance scoring support)
    if (filters.sortBy) {
      filteredAgents = this.sortAgents(filteredAgents, filters.sortBy, filters.sortOrder || 'asc', relevanceScores);
    } else if (filters.query) {
      // Default to relevance sorting when there's a search query
      filteredAgents = this.sortAgents(filteredAgents, 'relevance', 'desc', relevanceScores);
    }

    // Calculate pagination
    const total = filteredAgents.length;
    const totalPages = Math.ceil(total / pageSize);
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedAgents = filteredAgents.slice(startIndex, endIndex);

    // Log search results for debugging
    console.log(`📊 Search results: ${total} agents found, showing page ${page}/${totalPages}`);

    return {
      agents: paginatedAgents,
      total,
      page,
      pageSize,
      totalPages
    };
  }

  private sortAgents(
    agents: Agent[], 
    sortBy: string, 
    sortOrder: 'asc' | 'desc', 
    relevanceScores?: Map<string, number>
  ): Agent[] {
    return agents.sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'lastUse':
          const dateA = a.lastUseTimestamp ? new Date(a.lastUseTimestamp).getTime() : 0;
          const dateB = b.lastUseTimestamp ? new Date(b.lastUseTimestamp).getTime() : 0;
          comparison = dateB - dateA; // Most recent first by default
          break;
        case 'cost':
          const costA = parseFloat(a.costMessage || '0');
          const costB = parseFloat(b.costMessage || '0');
          comparison = costA - costB;
          break;
        case 'relevance':
          // Use relevance scores if available, otherwise fall back to recency
          if (relevanceScores) {
            const scoreA = relevanceScores.get(a.id) || 0;
            const scoreB = relevanceScores.get(b.id) || 0;
            comparison = scoreB - scoreA; // Higher scores first
          } else {
            const scoreA = a.lastUseTimestamp ? new Date(a.lastUseTimestamp).getTime() : 0;
            const scoreB = b.lastUseTimestamp ? new Date(b.lastUseTimestamp).getTime() : 0;
            comparison = scoreB - scoreA;
          }
          break;
      }

      return sortOrder === 'desc' ? -comparison : comparison;
    });
  }

  // Get unique AI models from agents
  getAvailableAiModels(agents: Agent[]): string[] {
    const models = new Set<string>();
    agents.forEach(agent => {
      if (agent.aiModel?.name) {
        models.add(agent.aiModel.name);
      }
    });
    return Array.from(models).sort();
  }

  // Get search suggestions based on agent names and descriptions
  getSearchSuggestions(agents: Agent[], query: string): string[] {
    if (!query || query.length < 2) return [];

    const suggestions = new Map<string, number>(); // suggestion -> relevance score
    const lowerQuery = query.toLowerCase();

    agents.forEach(agent => {
      // Add agent names that match (highest priority)
      if (agent.name.toLowerCase().includes(lowerQuery)) {
        const score = agent.name.toLowerCase().startsWith(lowerQuery) ? 100 : 50;
        suggestions.set(agent.name, Math.max(suggestions.get(agent.name) || 0, score));
      }

      // Add AI model names that match
      if (agent.aiModel?.name.toLowerCase().includes(lowerQuery)) {
        const score = agent.aiModel.name.toLowerCase().startsWith(lowerQuery) ? 80 : 40;
        suggestions.set(agent.aiModel.name, Math.max(suggestions.get(agent.aiModel.name) || 0, score));
      }

      // Add relevant keywords from description
      const words = agent.description.toLowerCase().split(/[^\w]+/);
      words.forEach(word => {
        if (word.length > 3 && word.includes(lowerQuery) && !suggestions.has(word)) {
          const score = word.startsWith(lowerQuery) ? 30 : 15;
          suggestions.set(word, score);
        }
      });

      // Add type-based suggestions
      if (agent.type.toLowerCase().includes(lowerQuery)) {
        const typeName = agent.type === 'ASSISTANT' ? 'assistente' : 'marketplace';
        suggestions.set(typeName, Math.max(suggestions.get(typeName) || 0, 60));
      }
    });

    // Sort suggestions by relevance score and return top 8
    return Array.from(suggestions.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(entry => entry[0]);
  }

  // Simulate search analytics and caching
  private searchCache = new Map<string, { result: SearchResult; timestamp: number }>();
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  private getCacheKey(filters: SearchFilters, page: number, pageSize: number): string {
    return JSON.stringify({ filters, page, pageSize });
  }

  private getFromCache(cacheKey: string): SearchResult | null {
    const cached = this.searchCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.CACHE_DURATION) {
      console.log('🎯 Returning cached search results');
      return cached.result;
    }
    return null;
  }

  private setCache(cacheKey: string, result: SearchResult): void {
    this.searchCache.set(cacheKey, { result, timestamp: Date.now() });
    
    // Clean old cache entries (simulate server-side cache management)
    if (this.searchCache.size > 100) {
      const entries = Array.from(this.searchCache.entries());
      entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
      entries.slice(0, 20).forEach(([key]) => this.searchCache.delete(key));
    }
  }

  private logSearchAnalytics(filters: SearchFilters, resultCount: number): void {
    console.log('📈 Search Analytics:', {
      query: filters.query || 'none',
      filters: Object.keys(filters).filter(k => k !== 'query' && filters[k as keyof SearchFilters] !== undefined),
      resultCount,
      timestamp: new Date().toISOString()
    });
  }

  // Simulate popular searches
  getPopularSearches(): Observable<string[]> {
    const popularSearches = [
      'assistant AI',
      'ChatGPT',
      'GPT-4',
      'marketplace',
      'navigazione web',
      'assistente virtuale',
      'claude',
      'gemini'
    ];
    
    return of(popularSearches).pipe(delay(100));
  }

  // Simulate trending topics
  getTrendingTopics(): Observable<string[]> {
    const trending = [
      'AI coding assistant',
      'multimodal AI',
      'voice assistant',
      'document analysis',
      'web scraping'
    ];
    
    return of(trending).pipe(delay(150));
  }
}
