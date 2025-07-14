import { Injectable } from '@angular/core';
import { Observable, of, throwError, delay } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { map, catchError } from 'rxjs/operators';

export interface WizardField {
  section: string;
  name: string;
  description: string;
  type: 'text' | 'long_text' | 'select' | 'image' | 'number' | 'boolean';
  required: boolean;
  default?: any;
  options?: WizardOption[];
  substitutions?: WizardSubstitution[];
}

export interface WizardOption {
  value: string;
  label: string;
  selected?: boolean;
  description?: string;
}

export interface WizardSubstitution {
  name: string;
  description: string;
  type: string;
  required: boolean;
}

export interface Wizard {
  id: string;
  name: string;
  description: string;
  fields: WizardField[];
}

export interface WizardData {
  [key: string]: any;
}

@Injectable({
  providedIn: 'root'
})
export class WizardService {
  private saveAttempts = new Map<string, number>();

  constructor(private http: HttpClient) {}

  getWizards(): Observable<Wizard[]> {
    return this.http.get<Wizard[]>('/data/wizards.json').pipe(
      catchError(error => {
        console.error('Error loading wizards:', error);
        return of([]);
      })
    );
  }

  getWizardById(id: string): Observable<Wizard | undefined> {
    return this.getWizards().pipe(
      map(wizards => wizards.find(wizard => wizard.id === id))
    );
  }

  saveWizardData(wizardId: string, data: WizardData): Observable<any> {
    const attemptKey = `${wizardId}_${Date.now()}`;
    const currentAttempt = (this.saveAttempts.get(wizardId) || 0) + 1;
    this.saveAttempts.set(wizardId, currentAttempt);

    console.log(`💾 Saving wizard data for ${wizardId}, attempt ${currentAttempt}`);

    // Simulate API call delay
    return of(null).pipe(
      delay(1000 + Math.random() * 1000), // 1-2 seconds delay
      map(() => {
        // Always fail on first attempt
        if (currentAttempt === 1) {
          console.error('❌ First attempt failed (simulated)');
          throw new Error('Server temporarily unavailable. Please try again.');
        }

        // Success on subsequent attempts
        console.log('✅ Save successful');
        this.saveAttempts.delete(wizardId); // Reset for future saves
        return {
          success: true,
          agentId: `agent_${wizardId}_${Date.now()}`,
          message: 'Agent created successfully'
        };
      }),
      catchError(error => {
        return throwError(() => error);
      })
    );
  }

  getFieldsBySection(fields: WizardField[]): { [section: string]: WizardField[] } {
    return fields.reduce((acc, field) => {
      if (!acc[field.section]) {
        acc[field.section] = [];
      }
      acc[field.section].push(field);
      return acc;
    }, {} as { [section: string]: WizardField[] });
  }

  validateData(fields: WizardField[], data: WizardData): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    for (const field of fields) {
      if (field.required) {
        const value = data[field.name];
        let isValid = false;
        
        if (field.type === 'boolean') {
          // For boolean fields, any value (true/false) is valid
          isValid = value !== null && value !== undefined;
        } else if (field.type === 'number') {
          // For number fields, 0 is a valid value
          isValid = value !== null && value !== undefined && value !== '';
        } else {
          // For text/select/image fields, check for non-empty string
          isValid = value && value.toString().trim() !== '';
        }
        
        if (!isValid) {
          errors.push(`${field.name} is required`);
        }
      }

      // Handle substitutions validation
      if (field.substitutions) {
        for (const sub of field.substitutions) {
          if (sub.required) {
            const subValue = data[sub.name];
            if (!subValue || subValue.toString().trim() === '') {
              errors.push(`${sub.name} is required`);
            }
          }
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  initializeData(fields: WizardField[]): WizardData {
    const data: WizardData = {};

    for (const field of fields) {
      // Set default values based on field type
      if (field.default !== undefined) {
        data[field.name] = field.default;
      } else if (field.type === 'select' && field.options) {
        // Set default selected option for select fields
        const selectedOption = field.options.find(opt => opt.selected);
        if (selectedOption) {
          data[field.name] = selectedOption.value;
        } else {
          data[field.name] = '';
        }
      } else if (field.type === 'boolean') {
        data[field.name] = false;
      } else if (field.type === 'number') {
        data[field.name] = 0;
      } else {
        // text, long_text, image fields
        data[field.name] = '';
      }

      // Initialize substitution fields
      if (field.substitutions) {
        for (const sub of field.substitutions) {
          data[sub.name] = '';
        }
      }
    }

    return data;
  }
}
