import { Component, Inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { WizardService, Wizard } from '../../services/wizard.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-agent-creation-modal',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatDividerModule
  ],
  template: `
    <div class="modal-header">
      <h2 mat-dialog-title>
        <mat-icon>add_circle</mat-icon>
        Crea Nuovo Agente
      </h2>
      <button mat-icon-button mat-dialog-close>
        <mat-icon>close</mat-icon>
      </button>
    </div>

    <mat-dialog-content class="modal-content">
      <div class="creation-options">
        <!-- Start from Scratch Option -->
        <mat-card class="option-card disabled" (click)="startFromScratch()">
          <mat-card-header>
            <mat-icon mat-card-avatar>build</mat-icon>
            <mat-card-title>Inizia da Zero</mat-card-title>
            <mat-card-subtitle>Crea un agente personalizzato da zero</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <p>Configura manualmente tutte le impostazioni del tuo agente</p>
            <div class="disabled-overlay">
              <span>Non implementato</span>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-divider></mat-divider>

        <!-- Wizard Options -->
        <div class="wizard-section">
          <h3>
            <mat-icon>auto_awesome</mat-icon>
            Wizard Pre-configurati
          </h3>
          <p class="section-description">
            Scegli un template pre-configurato per creare rapidamente il tuo agente
          </p>

          <div class="wizards-grid" *ngIf="!loadingWizards()">
            <mat-card 
              *ngFor="let wizard of wizards()" 
              class="wizard-card"
              (click)="selectWizard(wizard)">
              <mat-card-header>
                <mat-icon mat-card-avatar>auto_awesome</mat-icon>
                <mat-card-title>{{ wizard.name }}</mat-card-title>
              </mat-card-header>
              <mat-card-content>
                <p>{{ wizard.description }}</p>
                <div class="wizard-info">
                  <span class="field-count">
                    <mat-icon>list</mat-icon>
                    {{ wizard.fields.length }} campi da configurare
                  </span>
                </div>
              </mat-card-content>
              <mat-card-actions align="end">
                <button mat-button color="primary">
                  <mat-icon>arrow_forward</mat-icon>
                  Seleziona
                </button>
              </mat-card-actions>
            </mat-card>
          </div>

          <div *ngIf="loadingWizards()" class="loading-container">
            <mat-icon class="loading-icon">hourglass_empty</mat-icon>
            <p>Caricamento wizard...</p>
          </div>

          <div *ngIf="!loadingWizards() && wizards().length === 0" class="no-wizards">
            <mat-icon>info</mat-icon>
            <p>Nessun wizard disponibile</p>
          </div>
        </div>
      </div>
    </mat-dialog-content>
  `,
  styles: [`
    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 24px 24px 0 24px;
    }

    .modal-header h2 {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 0;
      color: #1976d2;
    }

    .modal-content {
      padding: 24px;
      min-height: 400px;
      max-height: 70vh;
      overflow-y: auto;
    }

    .creation-options {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .option-card {
      cursor: pointer;
      transition: all 0.3s ease;
      position: relative;
      overflow: hidden;
    }

    .option-card:not(.disabled):hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    }

    .option-card.disabled {
      cursor: not-allowed;
      opacity: 0.6;
    }

    .disabled-overlay {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(255, 255, 255, 0.8);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 500;
      color: #666;
    }

    .wizard-section h3 {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 0 0 8px 0;
      color: #424242;
    }

    .section-description {
      color: #757575;
      margin-bottom: 20px;
    }

    .wizards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 16px;
    }

    .wizard-card {
      cursor: pointer;
      transition: all 0.3s ease;
      border: 1px solid #e0e0e0;
    }

    .wizard-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      border-color: #1976d2;
    }

    .wizard-info {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid #f0f0f0;
    }

    .field-count {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 14px;
      color: #757575;
    }

    .field-count mat-icon {
      font-size: 16px;
      height: 16px;
      width: 16px;
    }

    .loading-container,
    .no-wizards {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 40px;
      text-align: center;
      color: #757575;
    }

    .loading-icon {
      font-size: 48px;
      height: 48px;
      width: 48px;
      margin-bottom: 16px;
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }

    @media (max-width: 768px) {
      .wizards-grid {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class AgentCreationModalComponent {
  protected readonly wizards = signal<Wizard[]>([]);
  protected readonly loadingWizards = signal(true);

  constructor(
    private dialogRef: MatDialogRef<AgentCreationModalComponent>,
    private wizardService: WizardService,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.loadWizards();
  }

  private loadWizards(): void {
    this.wizardService.getWizards()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (wizards) => {
          this.wizards.set(wizards);
          this.loadingWizards.set(false);
        },
        error: (error) => {
          console.error('Error loading wizards:', error);
          this.loadingWizards.set(false);
        }
      });
  }

  startFromScratch(): void {
    // Do nothing as requested
    console.log('Start from scratch clicked - not implemented');
  }

  selectWizard(wizard: Wizard): void {
    this.dialogRef.close({
      action: 'wizard',
      wizard: wizard
    });
  }
}
