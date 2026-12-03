
import {
  Component,
  OnInit,
  DestroyRef,
  ChangeDetectorRef,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

import {
  IonContent,
  IonIcon,
  IonSkeletonText
} from '@ionic/angular';

import { addIcons } from 'ionicons';

import {
  searchOutline,
  closeOutline,
  calendarOutline,
  peopleOutline,
  filmOutline,
  tvOutline,
  chevronBackOutline,
  chevronForwardOutline,
  alertCircleOutline,
  refreshOutline
} from 'ionicons/icons';

import { finalize, timeout, TimeoutError } from 'rxjs';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

// COMPONENTES
import {
  HeaderComponent
} from '../../shared/components/header/header.component';

// SERVICIOS
import {
  EpisodeService
} from '../../core/services/episode';

// MODELOS
import {
  Episode
} from '../../core/models/episode.model';

import {
  ApiResponse
} from '../../core/models/api-response.model';

@Component({
  selector: 'app-episodes',
  templateUrl: './episodes.page.html',
  styleUrls: ['./episodes.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonIcon,
    IonSkeletonText,
    HeaderComponent
  ]
})
export class EpisodesPage implements OnInit {

  private readonly episodeService = inject(EpisodeService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  episodes: Episode[] = [];

  searchTerm = '';
  errorMessage = '';

  isLoading = false;

  currentPage = 1;
  totalPages = 1;
  totalEpisodes = 0;

  private requestedPage = 1;

  skeletons = Array.from({ length: 6 });

  constructor() {

    addIcons({
      searchOutline,
      closeOutline,
      calendarOutline,
      peopleOutline,
      filmOutline,
      tvOutline,
      chevronBackOutline,
      chevronForwardOutline,
      alertCircleOutline,
      refreshOutline
    });

  }

  // ==========================================
  // INICIALIZACIÓN
  // ==========================================

  ngOnInit(): void {

    console.log('[Episodes] Componente inicializado');

    this.loadEpisodes(1);

  }

  // ==========================================
  // OBTENER EPISODIOS
  // ==========================================

  loadEpisodes(page: number = 1): void {

    if (this.isLoading) return;

    this.requestedPage = page;
    this.isLoading = true;
    this.errorMessage = '';

    console.log('[Episodes] Solicitando página:', page);

    this.episodeService.getAllEpisodes(page)
      .pipe(
        timeout(15000),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {

          this.isLoading = false;

          console.log('[Episodes] Petición finalizada');

          if (!this.destroyRef.destroyed) {
            this.cdr.markForCheck();
          }

        })
      )
      .subscribe({

        next: (response: ApiResponse<Episode>) => {

          console.log('[Episodes] Respuesta API:', response);

          if (
            !response ||
            !response.info ||
            !Array.isArray(response.results)
          ) {

            this.episodes = [];

            this.errorMessage =
              'La API devolvió una respuesta inválida.';

            return;

          }

          this.episodes = response.results;

          this.currentPage = page;
          this.totalPages = response.info.pages;
          this.totalEpisodes = response.info.count;

          console.log(
            '[Episodes] Episodios cargados:',
            this.episodes.length
          );

          this.cdr.markForCheck();

        },

        error: (error: unknown) => {

          console.error('[Episodes] Error completo:', error);

          this.handleError(error);

          this.cdr.markForCheck();

        }

      });

  }

  // ==========================================
  // GESTOR DE ERRORES
  // ==========================================

  private handleError(error: unknown): void {

    if (error instanceof TimeoutError) {

      this.errorMessage =
        'La API tardó demasiado en responder.';

      return;

    }

    if (error instanceof HttpErrorResponse) {

      console.error('[Episodes] Status:', error.status);
      console.error('[Episodes] URL:', error.url);
      console.error('[Episodes] Detalle:', error.error);

      switch (error.status) {

        case 0:
          this.errorMessage =
            'No se pudo conectar con la API. Verifica tu conexión.';
          break;

        case 400:
          this.errorMessage =
            'La solicitud contiene parámetros inválidos.';
          break;

        case 401:
          this.errorMessage =
            'No tienes autorización para acceder.';
          break;

        case 403:
          this.errorMessage =
            'La API rechazó la solicitud.';
          break;

        case 404:
          this.errorMessage =
            'No se encontraron episodios. Verifica la URL.';
          break;

        case 429:
          this.errorMessage =
            'Demasiadas solicitudes. Intenta nuevamente.';
          break;

        case 500:
        case 502:
        case 503:
          this.errorMessage =
            'El servidor de la API no está disponible.';
          break;

        default:
          this.errorMessage =
            `Error HTTP ${error.status}: ${error.message}`;

      }

      return;

    }

    this.errorMessage =
      'Ocurrió un error inesperado al cargar los episodios.';

  }

  // ==========================================
  // BUSCADOR LOCAL
  // ==========================================

  get filteredEpisodes(): Episode[] {

    const term = this.searchTerm.trim().toLowerCase();

    if (!term) return this.episodes;

    return this.episodes.filter(episode =>

      episode.name.toLowerCase().includes(term) ||

      episode.episode.toLowerCase().includes(term) ||

      episode.air_date.toLowerCase().includes(term)

    );

  }

  clearSearch(): void {

    this.searchTerm = '';

  }

  // ==========================================
  // PAGINACIÓN SIMPLE
  // ==========================================

  previousPage(): void {

    if (
      this.currentPage <= 1 ||
      this.isLoading
    ) {
      return;
    }

    this.loadEpisodes(this.currentPage - 1);

  }

  nextPage(): void {

    if (
      this.currentPage >= this.totalPages ||
      this.isLoading
    ) {
      return;
    }

    this.loadEpisodes(this.currentPage + 1);

  }

  // ==========================================
  // REINTENTAR
  // ==========================================

  retry(): void {

    this.loadEpisodes(this.requestedPage);

  }

  // ==========================================
  // OBTENER TEMPORADA
  // ==========================================

  getSeasonNumber(code: string): number {

    const match = code.match(/S(\d+)/i);

    return match ? Number(match[1]) : 0;

  }

  // ==========================================
  // OBTENER NÚMERO DE EPISODIO
  // ==========================================

  getEpisodeNumber(code: string): string {

    const match = code.match(/E(\d+)/i);

    return match ? match[1] : '00';

  }

  // ==========================================
  // COLOR SEGÚN TEMPORADA
  // ==========================================

  getSeasonColor(code: string): string {

    const colors: Record<number, string> = {

      1: '#97ce4c',
      2: '#38bdf8',
      3: '#c084fc',
      4: '#fbbf24',
      5: '#fb7185',
      6: '#2dd4bf',
      7: '#818cf8',
      8: '#fb923c'

    };

    return colors[this.getSeasonNumber(code)]
      || '#97ce4c';

  }

  
}
