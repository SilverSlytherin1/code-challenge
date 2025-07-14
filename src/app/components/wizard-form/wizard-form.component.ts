import {
  Component,
  Inject,
  DestroyRef,
  inject,
  ChangeDetectionStrategy,
  OnDestroy,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  MatDialogModule,
  MatDialogRef,
  MAT_DIALOG_DATA,
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatListModule } from '@angular/material/list';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import {
  WizardService,
  Wizard,
  WizardField,
  WizardData,
} from '../../services/wizard.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

export interface WizardFormData {
  wizard: Wizard;
}

@Component({
  selector: 'app-wizard-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    MatListModule,
    MatSnackBarModule,
    MatSlideToggleModule,
  ],
  template: `
    <div class="wizard-container">
      <!-- Header -->
      <div class="wizard-header">
        <h2 mat-dialog-title>
          <mat-icon>auto_awesome</mat-icon>
          {{ wizard.name }}
        </h2>
        <button mat-icon-button mat-dialog-close>
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <mat-dialog-content class="wizard-content">
        <div class="wizard-layout">
          <!-- Left Panel - Fields List -->
          <div class="fields-panel">
            <div class="panel-header">
              <h3>
                <mat-icon>list</mat-icon>
                Campi da Configurare
              </h3>
              <div class="progress-indicator">
                {{ completedFieldsCount }} / {{ totalFieldsCount }} completati
              </div>
            </div>

            <div class="sections-list">
              <div
                *ngFor="let section of sections; trackBy: trackBySectionName"
                class="section-group"
              >
                <h4 class="section-title">{{ section }}</h4>
                <mat-list>
                  <mat-list-item
                    *ngFor="
                      let field of getFieldsBySection(section);
                      trackBy: trackByFieldName
                    "
                    [class.completed]="isFieldCompleted(field)"
                    [class.active]="selectedField?.name === field.name"
                    (click)="selectField(field)"
                  >
                    <mat-icon
                      matListItemIcon
                      [color]="isFieldCompleted(field) ? 'primary' : ''"
                    >
                      {{
                        isFieldCompleted(field)
                          ? 'check_circle'
                          : 'radio_button_unchecked'
                      }}
                    </mat-icon>
                    <div matListItemTitle>{{ field.name }}</div>
                    <div matListItemLine class="field-type">
                      {{ getFieldTypeLabel(field.type) }}
                    </div>
                    <mat-icon
                      *ngIf="field.required"
                      matListItemMeta
                      color="warn"
                      >star</mat-icon
                    >
                  </mat-list-item>
                </mat-list>
              </div>
            </div>
          </div>

          <!-- Right Panel - Field Editor -->
          <div class="editor-panel">
            <div *ngIf="selectedField" class="field-editor">
              <div class="editor-header">
                <h3>{{ selectedField?.name }}</h3>
                <mat-icon
                  *ngIf="selectedField?.required"
                  color="warn"
                  matTooltip="Campo obbligatorio"
                  >star</mat-icon
                >
              </div>

              <p class="field-description">
                {{ selectedField?.description }}
              </p>

              <form [formGroup]="wizardForm" class="field-form">
                <!-- Text Input -->
                <mat-form-field
                  *ngIf="selectedField?.type === 'text'"
                  appearance="outline"
                  class="full-width"
                >
                  <mat-label>{{ selectedField?.name }}</mat-label>
                  <input matInput [formControlName]="selectedField.name" />
                  <mat-error
                    *ngIf="
                      getFieldControl(selectedField.name)?.hasError('required')
                    "
                  >
                    Questo campo è obbligatorio
                  </mat-error>
                </mat-form-field>

                <!-- Long Text / Textarea -->
                <mat-form-field
                  *ngIf="selectedField?.type === 'long_text'"
                  appearance="outline"
                  class="full-width"
                >
                  <mat-label>{{ selectedField?.name }}</mat-label>
                  <textarea
                    matInput
                    [formControlName]="selectedField.name"
                    rows="4"
                  ></textarea>
                  <mat-error
                    *ngIf="
                      getFieldControl(selectedField.name)?.hasError('required')
                    "
                  >
                    Questo campo è obbligatorio
                  </mat-error>
                </mat-form-field>

                <!-- Number Input -->
                <mat-form-field
                  *ngIf="selectedField?.type === 'number'"
                  appearance="outline"
                  class="full-width"
                >
                  <mat-label>{{ selectedField?.name }}</mat-label>
                  <input
                    matInput
                    type="number"
                    [formControlName]="selectedField.name"
                  />
                  <mat-error
                    *ngIf="
                      getFieldControl(selectedField.name)?.hasError('required')
                    "
                  >
                    Questo campo è obbligatorio
                  </mat-error>
                </mat-form-field>

                <!-- Boolean Toggle -->
                <div
                  *ngIf="selectedField?.type === 'boolean'"
                  class="boolean-field"
                >
                  <mat-slide-toggle [formControlName]="selectedField.name">
                    {{ selectedField?.name }}
                  </mat-slide-toggle>
                  <p class="field-hint">{{ selectedField?.description }}</p>
                </div>

                <!-- Select Dropdown -->
                <mat-form-field
                  *ngIf="selectedField?.type === 'select'"
                  appearance="outline"
                  class="full-width"
                >
                  <mat-label>{{ selectedField?.name }}</mat-label>
                  <mat-select [formControlName]="selectedField.name">
                    <mat-option
                      *ngFor="let option of selectedField?.options"
                      [value]="option.value"
                    >
                      <div class="option-content">
                        <div class="option-label">{{ option.label }}</div>
                        <div
                          *ngIf="option.description"
                          class="option-description"
                        >
                          {{ option.description }}
                        </div>
                      </div>
                    </mat-option>
                  </mat-select>
                  <mat-error
                    *ngIf="
                      getFieldControl(selectedField.name)?.hasError('required')
                    "
                  >
                    Questo campo è obbligatorio
                  </mat-error>
                </mat-form-field>

                <!-- Image Upload -->
                <div
                  *ngIf="selectedField?.type === 'image'"
                  class="image-upload"
                >
                  <input
                    type="file"
                    accept="image/*"
                    #fileInput
                    style="display: none;"
                    (change)="onFileSelected($event, selectedField.name)"
                  />
                  <div
                    class="upload-area"
                    (click)="fileInput.click(); $event.preventDefault()"
                  >
                    <div
                      *ngIf="!getImagePreview(selectedField.name)"
                      class="upload-placeholder"
                    >
                      <mat-icon>cloud_upload</mat-icon>
                      <p>Clicca per caricare un'immagine</p>
                      <p class="help-text">
                        Formati supportati: JPG, PNG, GIF (max 5MB)
                      </p>
                    </div>
                    <div
                      *ngIf="getImagePreview(selectedField.name)"
                      class="image-preview"
                    >
                      <img
                        [src]="getImagePreview(selectedField.name)"
                        alt="Preview"
                      />
                      <div class="image-actions">
                        <button
                          mat-icon-button
                          type="button"
                          (click)="removeImage(selectedField.name, $event)"
                        >
                          <mat-icon>delete</mat-icon>
                        </button>
                      </div>
                    </div>
                  </div>
                  <mat-error
                    *ngIf="
                      getFieldControl(selectedField.name)?.hasError('required')
                    "
                  >
                    Questo campo è obbligatorio
                  </mat-error>
                </div>

                <!-- Substitutions -->
                <div
                  *ngIf="
                    selectedField &&
                    selectedField.substitutions &&
                    selectedField.substitutions.length > 0
                  "
                  class="substitutions-section"
                >
                  <h4>Sostituzioni Richieste:</h4>
                  <div
                    *ngFor="
                      let sub of selectedField.substitutions;
                      trackBy: trackBySubstitutionName
                    "
                    class="substitution-field"
                  >
                    <mat-form-field appearance="outline" class="full-width">
                      <mat-label>{{ sub.name }}</mat-label>
                      <input
                        *ngIf="sub.type === 'text'"
                        matInput
                        [formControlName]="sub.name"
                      />
                      <textarea
                        *ngIf="sub.type === 'long_text'"
                        matInput
                        [formControlName]="sub.name"
                        rows="3"
                      ></textarea>
                      <mat-hint>{{ sub.description }}</mat-hint>
                      <mat-error
                        *ngIf="getFieldControl(sub.name)?.hasError('required')"
                      >
                        Questo campo è obbligatorio
                      </mat-error>
                    </mat-form-field>
                  </div>
                </div>
              </form>
            </div>

            <div *ngIf="!selectedField" class="no-field-selected">
              <mat-icon>arrow_back</mat-icon>
              <h3>Seleziona un campo</h3>
              <p>
                Scegli un campo dalla lista a sinistra per iniziare la
                configurazione
              </p>
            </div>
          </div>
        </div>
      </mat-dialog-content>

      <mat-dialog-actions class="wizard-actions">
        <div class="actions-left">
          <button mat-button mat-dialog-close>
            <mat-icon>cancel</mat-icon>
            Annulla
          </button>
        </div>

        <div class="actions-right">
          <button
            mat-raised-button
            color="primary"
            [disabled]="!canSave || isSaving"
            (click)="saveWizard()"
          >
            <mat-spinner *ngIf="isSaving" diameter="20"></mat-spinner>
            <mat-icon *ngIf="!isSaving">save</mat-icon>
            <span *ngIf="!isSaving">Crea Agente</span>
            <span *ngIf="isSaving">Salvataggio...</span>
          </button>
        </div>
      </mat-dialog-actions>
    </div>
  `,
  styles: [
    `
      .wizard-container {
        display: flex;
        flex-direction: column;
        height: 80vh;
        min-height: 600px;
      }

      .wizard-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 24px 24px 0 24px;
        border-bottom: 1px solid #e0e0e0;
      }

      .wizard-header h2 {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 0;
        color: #1976d2;
      }

      .wizard-content {
        flex: 1;
        padding: 0;
        overflow: hidden;
      }

      .wizard-layout {
        display: flex;
        height: 100%;
      }

      .fields-panel {
        width: 350px;
        border-right: 1px solid #e0e0e0;
        background-color: #fafafa;
        overflow-y: auto;
      }

      .panel-header {
        padding: 20px;
        border-bottom: 1px solid #e0e0e0;
        background-color: white;
        position: sticky;
        top: 0;
        z-index: 1;
      }

      .panel-header h3 {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0 0 8px 0;
        color: #424242;
      }

      .progress-indicator {
        font-size: 14px;
        color: #757575;
      }

      .sections-list {
        padding: 0;
      }

      .section-group {
        margin-bottom: 0;
      }

      .section-title {
        padding: 16px 20px 8px 20px;
        margin: 0;
        font-size: 14px;
        font-weight: 500;
        color: #666;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        background-color: #f5f5f5;
        border-bottom: 1px solid #e0e0e0;
      }

      .section-group mat-list {
        padding: 0;
      }

      .section-group mat-list-item {
        border-bottom: 1px solid #f0f0f0;
        cursor: pointer;
        transition: background-color 0.2s;
      }

      .section-group mat-list-item:hover {
        background-color: #f0f0f0;
      }

      .section-group mat-list-item.active {
        background-color: #e3f2fd;
        border-left: 4px solid #1976d2;
      }

      .section-group mat-list-item.completed {
        background-color: #f1f8e9;
      }

      .field-type {
        font-size: 12px;
        color: #999;
      }

      .editor-panel {
        flex: 1;
        padding: 24px;
        overflow-y: auto;
      }

      .field-editor {
        max-width: 600px;
      }

      .editor-header {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 16px;
      }

      .editor-header h3 {
        margin: 0;
        color: #424242;
      }

      .field-description {
        color: #757575;
        margin-bottom: 24px;
        font-style: italic;
      }

      .field-form {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .full-width {
        width: 100%;
      }

      .boolean-field {
        margin: 16px 0;
      }

      .field-hint {
        margin: 8px 0 0 32px;
        font-size: 12px;
        color: #757575;
      }

      .option-content {
        display: flex;
        flex-direction: column;
      }

      .option-label {
        font-weight: 500;
      }

      .option-description {
        font-size: 12px;
        color: #757575;
        margin-top: 4px;
      }

      .image-upload {
        margin: 16px 0;
      }

      .upload-area {
        border: 2px dashed #ddd;
        border-radius: 8px;
        padding: 20px;
        text-align: center;
        cursor: pointer;
        transition: border-color 0.3s, background-color 0.3s;
        background-color: #fafafa;
      }

      .upload-area:hover {
        border-color: #1976d2;
        background-color: #f0f8ff;
      }

      .upload-placeholder {
        color: #757575;
      }

      .upload-placeholder mat-icon {
        font-size: 48px;
        height: 48px;
        width: 48px;
        margin-bottom: 16px;
        color: #bbb;
      }

      .upload-placeholder p {
        margin: 8px 0;
      }

      .image-preview {
        position: relative;
        display: inline-block;
      }

      .image-preview img {
        max-width: 200px;
        max-height: 200px;
        border-radius: 8px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      }

      .image-actions {
        position: absolute;
        top: 8px;
        right: 8px;
        background: rgba(0, 0, 0, 0.7);
        border-radius: 50%;
      }

      .image-actions button {
        color: white;
      }

      .help-text {
        margin-top: 8px;
        color: #999;
        font-size: 12px;
      }

      .substitutions-section {
        margin-top: 24px;
        padding-top: 24px;
        border-top: 1px solid #e0e0e0;
      }

      .substitutions-section h4 {
        margin: 0 0 16px 0;
        color: #424242;
      }

      .substitution-field {
        margin-bottom: 16px;
      }

      .no-field-selected {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 300px;
        text-align: center;
        color: #757575;
      }

      .no-field-selected mat-icon {
        font-size: 48px;
        height: 48px;
        width: 48px;
        margin-bottom: 16px;
      }

      .wizard-actions {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px 24px;
        border-top: 1px solid #e0e0e0;
        background-color: #fafafa;
      }

      .actions-left,
      .actions-right {
        display: flex;
        gap: 12px;
      }

      @media (max-width: 1024px) {
        .fields-panel {
          width: 300px;
        }
      }

      @media (max-width: 768px) {
        .wizard-layout {
          flex-direction: column;
        }

        .fields-panel {
          width: 100%;
          height: 200px;
        }

        .editor-panel {
          padding: 16px;
        }
      }
    `,
  ],
})
export class WizardFormComponent implements OnDestroy {
  wizard: Wizard;
  wizardForm!: FormGroup;
  selectedField: WizardField | null = null;
  isSaving = false;
  imagePreviewUrls: { [fieldName: string]: string } = {};
  private destroyRef = inject(DestroyRef);
  private fieldSwitchTimeout: any;
  private _completedFieldsCount: number = 0;
  private _sections: string[] = [];

  constructor(
    private dialogRef: MatDialogRef<WizardFormComponent>,
    private wizardService: WizardService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef,
    @Inject(MAT_DIALOG_DATA) public data: WizardFormData
  ) {
    this.wizard = data.wizard;
    this.initializeForm();

    // Select first field by default
    if (this.wizard.fields.length > 0) {
      this.selectedField = this.wizard.fields[0];
    }
  }

  ngOnDestroy(): void {
    // Clean up any pending timeouts
    if (this.fieldSwitchTimeout) {
      clearTimeout(this.fieldSwitchTimeout);
    }
  }

  // Computed properties - converted to methods
  get sections(): string[] {
    const sectionSet = new Set(
      this.wizard.fields.map((field) => field.section)
    );
    return Array.from(sectionSet);
  }

  get completedFieldsCount(): number {
    return this.wizard.fields.filter((field) => this.isFieldCompleted(field))
      .length;
  }

  get totalFieldsCount(): number {
    return this.wizard.fields.length;
  }

  get canSave(): boolean {
    if (!this.wizardForm) return false;

    // Use the wizard service validation
    const formData = this.wizardForm.value;
    const validation = this.wizardService.validateData(
      this.wizard.fields,
      formData
    );

    return validation.isValid;
  }

  private initializeForm(): void {
    const formControls: { [key: string]: FormControl } = {};

    // Use wizard service to get properly initialized data
    const initialData = this.wizardService.initializeData(this.wizard.fields);

    // Initialize form controls for all fields
    for (const field of this.wizard.fields) {
      const validators = field.required ? [Validators.required] : [];
      const defaultValue = initialData[field.name];

      formControls[field.name] = new FormControl(defaultValue, validators);

      // Initialize substitution controls
      if (field.substitutions) {
        for (const sub of field.substitutions) {
          const subValidators = sub.required ? [Validators.required] : [];
          const subDefaultValue = initialData[sub.name] || '';
          formControls[sub.name] = new FormControl(
            subDefaultValue,
            subValidators
          );
        }
      }
    }

    this.wizardForm = new FormGroup(formControls);

    // Add debounced value changes listener to prevent lag
    this.wizardForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        // Manually trigger change detection for computed properties
        this.cdr.markForCheck();
      });
  }

  getFieldsBySection(section: string): WizardField[] {
    return this.wizard.fields.filter((field) => field.section === section);
  }

  trackByFieldName(index: number, field: WizardField): string {
    return field.name;
  }

  trackBySubstitutionName(index: number, sub: any): string {
    return sub.name;
  }

  trackBySectionName(index: number, section: string): string {
    return section;
  }

  getFieldControl(fieldName: string): FormControl | null {
    if (!this.wizardForm || !fieldName) {
      return null;
    }
    return this.wizardForm.get(fieldName) as FormControl;
  }

  getFieldValue(fieldName: string): any {
    const control = this.getFieldControl(fieldName);
    return control?.value;
  }

  selectField(field: WizardField): void {
    // Clear any pending field switch timeout
    if (this.fieldSwitchTimeout) {
      clearTimeout(this.fieldSwitchTimeout);
    }

    // Ensure form is properly updated before switching
    if (this.wizardForm) {
      this.wizardForm.updateValueAndValidity();
    }

    this.selectedField = structuredClone(field);

    // Reset form controls for the selected field to ensure clean state
    if (field && this.wizardForm) {
      const fieldControl = this.getFieldControl(field.name);
      if (fieldControl) {
        // Always reset to the actual stored value or default value for the field
        // This ensures the field displays its correct data, not residual values from other fields
        const initialData = this.wizardService.initializeData(
          this.wizard.fields
        );
        const storedValue = fieldControl.value;
        console.log(
          `Resetting field: ${field.name}, storedValue:`,
          storedValue
        );
        const defaultValue = initialData[field.name];

        // Use stored value if it exists, otherwise use the default value
        const correctValue =
          storedValue !== null &&
          storedValue !== undefined &&
          storedValue !== ''
            ? storedValue
            : defaultValue;

        fieldControl.patchValue(correctValue);
        fieldControl.markAsTouched();
      }

      // Also reset substitution fields if they exist
      if (field.substitutions) {
        for (const sub of field.substitutions) {
          const subControl = this.getFieldControl(sub.name);
          if (subControl) {
            // Reset substitution fields to their correct values as well
            const initialData = this.wizardService.initializeData(
              this.wizard.fields
            );
            const storedSubValue = subControl.value;
            const defaultSubValue = initialData[sub.name] || '';

            const correctSubValue =
              storedSubValue !== null &&
              storedSubValue !== undefined &&
              storedSubValue !== ''
                ? storedSubValue
                : defaultSubValue;

            subControl.patchValue(correctSubValue);
            subControl.markAsTouched();
          }
        }
      }
    }

    // Manually trigger change detection for OnPush strategy
    this.cdr.markForCheck();
    this.wizardForm.updateValueAndValidity();

    // Clear the timeout reference
    this.fieldSwitchTimeout = null;
  }

  isFieldCompleted(field: WizardField): boolean {
    if (!this.wizardForm) {
      return false;
    }

    const control = this.getFieldControl(field.name);
    const value = control?.value;

    // Check main field completion
    let isMainFieldValid = false;

    if (field.required) {
      if (field.type === 'boolean') {
        // For boolean fields, any value (true/false) is valid
        isMainFieldValid = value !== null && value !== undefined;
      } else if (field.type === 'number') {
        // For number fields, 0 is a valid value
        isMainFieldValid =
          value !== null && value !== undefined && value !== '';
      } else {
        // For text/select/image fields, check for non-empty string
        isMainFieldValid = value && value.toString().trim() !== '';
      }
    } else {
      // If field is not required, it's always considered completed
      isMainFieldValid = true;
    }

    // Check substitutions if main field is valid
    if (field.substitutions && isMainFieldValid) {
      for (const sub of field.substitutions) {
        if (sub.required) {
          const subControl = this.getFieldControl(sub.name);
          const subValue = subControl?.value;
          if (!subValue || subValue.toString().trim() === '') {
            isMainFieldValid = false;
            break;
          }
        }
      }
    }

    return isMainFieldValid;
  }

  getFieldTypeLabel(type: string): string {
    const typeLabels: { [key: string]: string } = {
      text: 'Testo',
      long_text: 'Testo lungo',
      select: 'Selezione',
      image: 'Immagine',
      number: 'Numero',
      boolean: 'Booleano',
    };
    return typeLabels[type] || type;
  }

  onFileSelected(event: Event, fieldName: string): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];

      // Validate file size (5MB limit)
      if (file.size > 5 * 1024 * 1024) {
        this.snackBar.open(
          'File troppo grande. Dimensione massima: 5MB',
          'Chiudi',
          {
            duration: 3000,
            panelClass: ['error-snackbar'],
          }
        );
        // Reset the input
        input.value = '';
        return;
      }

      // Validate file type
      if (!file.type.startsWith('image/')) {
        this.snackBar.open(
          'Formato file non supportato. Usa JPG, PNG o GIF',
          'Chiudi',
          {
            duration: 3000,
            panelClass: ['error-snackbar'],
          }
        );
        // Reset the input
        input.value = '';
        return;
      }

      // Get the form control for this field
      const control = this.getFieldControl(fieldName);
      if (!control) {
        return;
      }

      // Create preview URL
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;

        // Update preview URL
        this.imagePreviewUrls[fieldName] = result;

        // Update form value with file name - use patchValue to avoid conflicts
        control.patchValue(file.name);
        control.markAsTouched();
        control.updateValueAndValidity();

        // Trigger change detection
        this.cdr.markForCheck();
      };
      reader.readAsDataURL(file);
    }
  }

  getImagePreview(fieldName: string): string | null {
    return this.imagePreviewUrls[fieldName] || null;
  }

  removeImage(fieldName: string, event: Event): void {
    event.stopPropagation();
    event.preventDefault();

    // Remove preview URL
    delete this.imagePreviewUrls[fieldName];

    // Get the form control for this field
    const control = this.getFieldControl(fieldName);
    if (control) {
      // Clear form value using patchValue to avoid conflicts
      control.patchValue('');
      control.markAsTouched();
      control.updateValueAndValidity();

      // Trigger change detection
      this.cdr.markForCheck();
    }
  }

  saveWizard(): void {
    if (!this.canSave || this.isSaving) return;

    this.isSaving = true;
    const formData = this.wizardForm.value;

    this.wizardService
      .saveWizardData(this.wizard.id, formData)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.isSaving = false;
          this.cdr.markForCheck();
          this.snackBar.open('Agente creato con successo!', 'Chiudi', {
            duration: 3000,
            panelClass: ['success-snackbar'],
          });
          this.dialogRef.close({
            success: true,
            result: result,
          });
        },
        error: (error) => {
          this.isSaving = false;
          this.cdr.markForCheck();

          // Show error message with retry action
          const snackBarRef = this.snackBar.open(
            error.message || 'Errore durante il salvataggio. Riprova.',
            'Riprova',
            {
              duration: 8000,
              panelClass: ['error-snackbar'],
            }
          );

          // Handle retry action
          snackBarRef.onAction().subscribe(() => {
            this.saveWizard(); // Retry the save operation
          });
        },
      });
  }
}
