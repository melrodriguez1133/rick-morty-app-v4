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

// COMPONENTES IONIC
import {
  IonContent,
  IonIcon,
  IonSkeletonText,
  IonSpinner
} from '@ionic/angular';

// ICONOS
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
  refreshOutline,
  optionsOutline,
  serverOutline
} from 'ionicons/icons';

// RXJS
import {
  Subject,
  EMPTY,
  of,
  timer,
  switchMap,
  tap,
  catchError,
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
  LocationService,
  LocationFilters
} from '../../core/services/location';

// MODELOS
import {
  Location
} from '../../core/models/location.model';

import {
  ApiResponse
} from '../../core/models/api-response.model';

import { CardComponent } from '../../shared/components/card/card.component';

import type {
  FavoriteType,
  FavoriteChange
} from '../../shared/components/card/card.component';

// ==========================================
// TIPOS DE BÚSQUEDA
// ==========================================

type SearchField =
  'name' |
  'type' |
  'dimension';


// ==========================================
// INTERFAZ DE PETICIÓN
// ==========================================

interface LocationRequest {

  page: number;

  term: string;

  field: SearchField;

  delay: number;

}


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
    IonSpinner,
    HeaderComponent,
    CardComponent
  ]
})
export class LocationsPage implements OnInit {

  @ViewChild(IonContent)
  content?: IonContent;


  // ==========================================
  // INYECCIÓN DE DEPENDENCIAS
  // ==========================================

  private readonly locationService =
    inject(LocationService);

  private readonly destroyRef =
    inject(DestroyRef);

  private readonly cdr =
    inject(ChangeDetectorRef);


  // ==========================================
  // VARIABLES
  // ==========================================

  locations: Location[] = [];

  searchTerm = '';

  searchField: SearchField = 'name';

  errorMessage = '';

  isLoading = false;

  currentPage = 1;

  totalPages = 1;

  totalLocations = 0;

  skeletons = Array.from({ length: 6 });


  // ==========================================
  // INFORMACIÓN DE LA PETICIÓN
  // ==========================================

  private requestedPage = 1;

  private requestCounter = 0;

  private readonly requestSubject =
    new Subject<LocationRequest>();


  // ==========================================
  // CONSTRUCTOR
  // ==========================================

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
      refreshOutline,
      optionsOutline,
      serverOutline
    });

  }


  // ==========================================
  // INICIALIZACIÓN
  // ==========================================

  ngOnInit(): void {
    this.loadFavorites();

    console.info(
      '[LOCATIONS] Componente inicializado'
    );

    this.initializeRequests();

    this.loadLocations(1);

  }


  // ==========================================
  // CONFIGURAR PETICIONES HTTP
  // ==========================================

  private initializeRequests(): void {

    this.requestSubject
      .pipe(

        // Cancelar cualquier petición anterior
        // cuando se genera una nueva búsqueda.

        switchMap((request: LocationRequest) => {

          const requestId = ++this.requestCounter;

          const startTime = performance.now();

          this.isLoading = true;

          this.errorMessage = '';

          this.locations = [];

          this.cdr.markForCheck();

          console.log(
            '========================================'
          );

          console.info(
            `[REQUEST #${requestId}] Nueva solicitud`
          );

          console.log(
            '[REQUEST] Página:',
            request.page
          );

          console.log(
            '[REQUEST] Campo:',
            request.field
          );

          console.log(
            '[REQUEST] Término:',
            request.term
          );


          // Esperar antes de realizar la petición
          // cuando el usuario está escribiendo.

          const wait$ = request.delay > 0
            ? timer(request.delay)
            : of(0);


          return wait$.pipe(

            switchMap(() => {

              const filters =
                this.buildFilters(
                  request.term,
                  request.field
                );

              console.log(
                '[QUERY] Filtros enviados:',
                filters
              );

              return this.locationService
                .getAllLocations(
                  request.page,
                  filters
                )
                .pipe(

                  timeout(15000)

                );

            }),

            tap((response: ApiResponse<Location>) => {

              this.processResponse(
                response,
                request.page
              );

              console.info(
                `[REQUEST #${requestId}] Solicitud exitosa`
              );

            }),

            catchError((error: unknown) => {

              console.error(
                `[REQUEST #${requestId}] Error:`,
                error
              );

              this.handleError(error);

              return EMPTY;

            }),

            finalize(() => {

              const duration =
                Math.round(
                  performance.now() - startTime
                );

              this.isLoading = false;

              console.info(
                `[REQUEST #${requestId}] Flujo finalizado`
              );

              console.log(
                '[REQUEST] Duración total:',
                `${duration} ms`
              );

              console.log(
                '========================================'
              );

              if (!this.destroyRef.destroyed) {

                this.cdr.markForCheck();

              }

            })

          );

        }),

        takeUntilDestroyed(this.destroyRef)

      )
      .subscribe();

  }


  // ==========================================
  // CONSTRUIR FILTROS
  // ==========================================

  private buildFilters(
    term: string,
    field: SearchField
  ): LocationFilters {

    const filters: LocationFilters = {};

    const value = term.trim();

    if (!value) {

      return filters;

    }

    // Asignar dinámicamente el Query Param.

    filters[field] = value;

    return filters;

  }


  // ==========================================
  // PROCESAR RESPUESTA DEL BACKEND
  // ==========================================

  private processResponse(
    response: ApiResponse<Location>,
    page: number
  ): void {

    if (
      !response ||
      !response.info ||
      !Array.isArray(response.results)
    ) {

      throw new Error(
        'La API devolvió una respuesta inválida.'
      );

    }

    // La API ya devuelve los resultados filtrados.

    this.locations = response.results;

    // Actualizar paginación según la búsqueda.

    this.currentPage = page;

    this.totalPages = response.info.pages;

    this.totalLocations = response.info.count;


    console.info(
      '[RESPONSE] Datos procesados correctamente'
    );

    console.log(
      '[RESPONSE] Página actual:',
      this.currentPage
    );

    console.log(
      '[RESPONSE] Total de páginas:',
      this.totalPages
    );

    console.log(
      '[RESPONSE] Total de coincidencias:',
      this.totalLocations
    );

    console.log(
      '[RESPONSE] Registros de esta página:',
      this.locations.length
    );

    console.log(
      '[RESPONSE] Página anterior:',
      response.info.prev
    );

    console.log(
      '[RESPONSE] Página siguiente:',
      response.info.next
    );

    this.cdr.markForCheck();

    this.content?.scrollToTop(300);

  }


  // ==========================================
  // CARGAR UBICACIONES
  // ==========================================

  loadLocations(
    page: number = 1,
    delay: number = 0
  ): void {

    if (this.destroyRef.destroyed) {

      return;

    }

    this.requestedPage = page;

    this.requestSubject.next({

      page,

      term: this.searchTerm.trim(),

      field: this.searchField,

      delay

    });

  }


  // ==========================================
  // EVENTO DE BÚSQUEDA
  // ==========================================

  onSearch(value: string): void {

    this.searchTerm = value ?? '';

    console.info(
      '[SEARCH] Texto ingresado:',
      this.searchTerm
    );

    console.log(
      '[SEARCH] Reiniciando paginación'
    );

    this.currentPage = 1;

    this.totalPages = 1;

    this.totalLocations = 0;

    // Esperar 400 ms antes de enviar la petición.

    this.loadLocations(1, 400);

  }


  // ==========================================
  // CAMBIAR TIPO DE BÚSQUEDA
  // ==========================================

  onSearchFieldChange(field: SearchField): void {

    this.searchField = field;

    console.info(
      '[SEARCH] Nuevo campo de búsqueda:',
      field
    );

    this.currentPage = 1;

    this.totalPages = 1;

    this.totalLocations = 0;

    this.loadLocations(1);

  }


  // ==========================================
  // LIMPIAR BÚSQUEDA
  // ==========================================

  clearSearch(): void {

    this.searchTerm = '';

    this.currentPage = 1;

    this.totalPages = 1;

    this.totalLocations = 0;

    console.info(
      '[SEARCH] Filtros eliminados'
    );

    console.info(
      '[SEARCH] Solicitando listado sin filtros'
    );

    this.loadLocations(1);

  }


  // ==========================================
  // VERIFICAR BÚSQUEDA ACTIVA
  // ==========================================

  get hasSearch(): boolean {

    return this.searchTerm.trim().length > 0;

  }


  // ==========================================
  // RESULTADOS DEL BACKEND
  // ==========================================

  get filteredLocations(): Location[] {

    // Ya no utilizamos filter().
    // El backend realiza el filtrado.

    return this.locations;

  }


  // ==========================================
  // PLACEHOLDER DINÁMICO
  // ==========================================

  get searchPlaceholder(): string {

    switch (this.searchField) {

      case 'name':

        return 'Buscar ubicación...';

      case 'type':

        return 'Ej. Planet, Space station...';

      case 'dimension':

        return 'Ej. Dimension C-137...';

      default:

        return 'Buscar ubicación...';

    }

  }


  // ==========================================
  // QUERY PARAM VISIBLE
  // ==========================================

  get queryPreview(): string {

    const page = this.requestedPage;

    const term = this.searchTerm.trim();

    if (!term) {

      return `?page=${page}`;

    }

    return (
      `?page=${page}` +
      `&${this.searchField}=` +
      encodeURIComponent(term)
    );

  }


  // ==========================================
  // PAGINACIÓN NUMÉRICA AVANZADA
  // ==========================================

  get visiblePages(): (number | string)[] {

    const total = this.totalPages;

    const current = this.currentPage;

    if (total <= 6) {

      return Array.from(
        { length: total },
        (_, index) => index + 1
      );

    }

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

    if (typeof page !== 'number') {

      return;

    }

    if (
      page < 1 ||
      page > this.totalPages ||
      page === this.currentPage ||
      this.isLoading
    ) {

      return;

    }

    console.info(
      '[PAGINATION] Cambiando a página:',
      page
    );

    console.log(
      '[PAGINATION] Conservando filtro:',
      this.searchTerm
    );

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

    this.changePage(
      this.currentPage - 1
    );

  }


  // ==========================================
  // PÁGINA SIGUIENTE
  // ==========================================

  nextPage(): void {

    this.changePage(
      this.currentPage + 1
    );

  }


  // ==========================================
  // ÚLTIMA PÁGINA
  // ==========================================

  lastPage(): void {

    this.changePage(
      this.totalPages
    );

  }


  // ==========================================
  // REINTENTAR PETICIÓN
  // ==========================================

  retry(): void {

    console.info(
      '[RETRY] Reintentando solicitud'
    );

    this.loadLocations(
      this.requestedPage
    );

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

    return types[type] ||
      type ||
      'Desconocido';

  }


  // ==========================================
  // GESTOR DE ERRORES
  // ==========================================

  private handleError(error: unknown): void {

    this.locations = [];

    this.totalLocations = 0;

    this.totalPages = 1;

    console.error(
      '[ERROR] Información completa:',
      error
    );

    // ERROR DE TIEMPO DE ESPERA

    if (error instanceof TimeoutError) {

      this.errorMessage =
        'La API tardó demasiado en responder.';

      return;

    }


    // ERRORES HTTP

    if (error instanceof HttpErrorResponse) {

      console.error(
        '[HTTP] Status:',
        error.status
      );

      console.error(
        '[HTTP] URL:',
        error.url
      );

      console.error(
        '[HTTP] Respuesta:',
        error.error
      );


      // La API puede devolver 404 cuando
      // una búsqueda no tiene coincidencias.

      if (
        error.status === 404 &&
        this.hasSearch
      ) {

        this.errorMessage = '';

        this.currentPage = 1;

        console.warn(
          '[SEARCH] No existen coincidencias'
        );

        console.info(
          '[SEARCH] Se mostrará el estado vacío'
        );

        return;

      }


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


    if (error instanceof Error) {

      this.errorMessage = error.message;

      return;

    }

    this.errorMessage =
      'Ocurrió un error inesperado.';

  }

// ==========================================
// SISTEMA DE FAVORITOS
// ==========================================

private readonly FAVORITES_KEY = 'rick_morty_favorites';

favorites: {
  characters: number[];
  locations: number[];
  episodes: number[];
} = {
  characters: [],
  locations: [],
  episodes: []
};

// ==========================================
// MÉTODO 1: VERIFICAR SI ES FAVORITO
// ==========================================

isFavorite(id: number, type: FavoriteType): boolean {

  return this.favorites[type].includes(id);

}

// ==========================================
// MÉTODO 2: AGREGAR O ELIMINAR FAVORITO
// ==========================================

onFavoriteChange(event: FavoriteChange): void {

  const { id, type, favorite } = event;

  if (favorite) {

    // Agregar ID si todavía no existe
    if (!this.favorites[type].includes(id)) {
      this.favorites[type].push(id);
    }

  } else {

    // Eliminar ID
    this.favorites[type] = this.favorites[type].filter(
      favoriteId => favoriteId !== id
    );

  }

  // Guardar JSON en Local Storage
  localStorage.setItem(
    this.FAVORITES_KEY,
    JSON.stringify(this.favorites)
  );

  console.log('[FAVORITES] Actualizados:', this.favorites);

}
loadFavorites(): void {

  try {

    const stored = localStorage.getItem(this.FAVORITES_KEY);

    if (stored) {
      this.favorites = JSON.parse(stored);
    }

  } catch (error) {

    console.error('Error cargando favoritos:', error);

  }

}
}