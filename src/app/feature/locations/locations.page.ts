import {
  Component,
  OnInit,
  DestroyRef,
  ChangeDetectorRef,
  ViewChild,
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
  globeOutline,
  planetOutline,
  peopleOutline,
  layersOutline,
  chevronBackOutline,
  chevronForwardOutline,
  alertCircleOutline,
  refreshOutline
} from 'ionicons/icons';

import {
  finalize,
  timeout,
  TimeoutError
} from 'rxjs';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

// COMPONENTES
import {
  HeaderComponent
} from '../../shared/components/header/header.component';

// SERVICIOS
import {
  LocationService
} from '../../core/services/location';

// MODELOS
import {
  Location
} from '../../core/models/location.model';

import {
  ApiResponse
} from '../../core/models/api-response.model';

@Component({
  selector: 'app-locations',
  templateUrl: './locations.page.html',
  styleUrls: ['./locations.page.scss'],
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
export class LocationsPage implements OnInit {

  @ViewChild(IonContent)
  content?: IonContent;

  private readonly locationService = inject(LocationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  // ==========================================
  // VARIABLES
  // ==========================================

  locations: Location[] = [];

  searchTerm = '';
  errorMessage = '';

  isLoading = false;

  currentPage = 1;
  totalPages = 1;
  totalLocations = 0;

  private requestedPage = 1;

  skeletons = Array.from({ length: 6 });

  constructor() {

    addIcons({
      searchOutline,
      closeOutline,
      globeOutline,
      planetOutline,
      peopleOutline,
      layersOutline,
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

    console.log('[Locations] Componente inicializado');

    this.loadLocations(1);

  }

  // ==========================================
  // OBTENER UBICACIONES DESDE LA API
  // ==========================================

  loadLocations(page: number = 1): void {

    if (this.isLoading) return;

    this.requestedPage = page;
    this.isLoading = true;
    this.errorMessage = '';

    console.log('[Locations] Solicitando página:', page);

    this.locationService.getAllLocations(page)
      .pipe(

        timeout(15000),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.isLoading = false;

          if (!this.destroyRef.destroyed) {

            this.cdr.markForCheck();

          }

        })

      )
      .subscribe({

        next: (response: ApiResponse<Location>) => {

          console.log('[Locations] Respuesta:', response);

          if (
            !response ||
            !response.info ||
            !Array.isArray(response.results)
          ) {

            this.locations = [];

            this.errorMessage =
              'La API devolvió una respuesta inválida.';

            return;

          }

          // Actualizar listado
          this.locations = response.results;

          // Actualizar paginación
          this.currentPage = page;
          this.totalPages = response.info.pages;
          this.totalLocations = response.info.count;

          console.log(
            '[Locations] Página actual:',
            this.currentPage
          );

          console.log(
            '[Locations] Total de páginas:',
            this.totalPages
          );

          console.log(
            '[Locations] Ubicaciones cargadas:',
            this.locations.length
          );

          this.cdr.markForCheck();

          // Regresar al inicio del listado
          this.content?.scrollToTop(300);

        },

        error: (error: unknown) => {

          console.error('[Locations] Error:', error);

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

      console.error('[Locations] Status:', error.status);
      console.error('[Locations] URL:', error.url);
      console.error('[Locations] Detalle:', error.error);

      switch (error.status) {

        case 0:

          this.errorMessage =
            'No se pudo conectar con la API.';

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
            'No se encontraron ubicaciones.';

          break;

        case 429:

          this.errorMessage =
            'Demasiadas solicitudes. Intenta nuevamente.';

          break;

        case 500:
        case 502:
        case 503:

          this.errorMessage =
            'El servidor no está disponible.';

          break;

        default:

          this.errorMessage =
            `Error HTTP ${error.status}: ${error.message}`;

      }

      return;

    }

    this.errorMessage =
      'Ocurrió un error inesperado.';

  }

  // ==========================================
  // BUSCADOR LOCAL
  // ==========================================

  get filteredLocations(): Location[] {

    const term = this.searchTerm
      .trim()
      .toLowerCase();

    if (!term) return this.locations;

    return this.locations.filter(location =>

      location.name.toLowerCase().includes(term) ||

      location.type.toLowerCase().includes(term) ||

      location.dimension.toLowerCase().includes(term)

    );

  }

  clearSearch(): void {

    this.searchTerm = '';

  }

  // ==========================================
  // PAGINACIÓN NUMÉRICA AVANZADA
  // ==========================================

  get visiblePages(): (number | string)[] {

    const total = this.totalPages;
    const current = this.currentPage;

    // Mostrar todas cuando hay pocas páginas

    if (total <= 6) {

      return Array.from(
        { length: total },
        (_, index) => index + 1
      );

    }

    // Cuando estamos cerca del inicio

    if (current <= 3) {

      return [
        1,
        2,
        3,
        4,
        '...',
        total
      ];

    }

    // Cuando estamos cerca del final

    if (current >= total - 2) {

      return [
        1,
        '...',
        total - 3,
        total - 2,
        total - 1,
        total
      ];

    }

    // Cuando estamos en páginas intermedias

    return [
      1,
      '...',
      current - 1,
      current,
      current + 1,
      '...',
      total
    ];

  }

  // ==========================================
  // CAMBIAR PÁGINA
  // ==========================================

  changePage(page: number | string): void {

    // Los puntos suspensivos no son páginas

    if (typeof page !== 'number') return;

    // Validar límites

    if (
      page < 1 ||
      page > this.totalPages ||
      page === this.currentPage ||
      this.isLoading
    ) {

      return;

    }

    this.loadLocations(page);

  }

  // ==========================================
  // PRIMERA PÁGINA
  // ==========================================

  firstPage(): void {

    this.changePage(1);

  }

  // ==========================================
  // PÁGINA ANTERIOR
  // ==========================================

  previousPage(): void {

    this.changePage(this.currentPage - 1);

  }

  // ==========================================
  // PÁGINA SIGUIENTE
  // ==========================================

  nextPage(): void {

    this.changePage(this.currentPage + 1);

  }

  // ==========================================
  // ÚLTIMA PÁGINA
  // ==========================================

  lastPage(): void {

    this.changePage(this.totalPages);

  }

  // ==========================================
  // REINTENTAR PETICIÓN
  // ==========================================

  retry(): void {

    this.loadLocations(this.requestedPage);

  }

  // ==========================================
  // TRADUCIR TIPOS DE UBICACIONES
  // ==========================================

  translateType(type: string): string {

    const types: Record<string, string> = {

      'Planet': 'Planeta',
      'Cluster': 'Cúmulo',
      'Space station': 'Estación espacial',
      'Microverse': 'Microverso',
      'Dimension': 'Dimensión',
      'Dream': 'Sueño',
      'TV': 'Televisión',
      'Resort': 'Complejo turístico',
      'Fantasy town': 'Ciudad fantástica',
      'unknown': 'Desconocido'

    };

    return types[type] || type || 'Desconocido';

  }

}