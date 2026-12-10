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
  IonSkeletonText,
  IonSpinner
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

import {
  Subject,
  Observable,
  EMPTY,
  of,
  timer,
  map,
  tap,
  switchMap,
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
  EpisodeService
} from '../../core/services/episode';

// MODELOS
import {
  Episode
} from '../../core/models/episode.model';

import {
  ApiResponse
} from '../../core/models/api-response.model';
import { CardComponent } from '../../shared/components/card/card.component';

import type {
  FavoriteType,
  FavoriteChange
} from '../../shared/components/card/card.component';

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
    IonSpinner,
    HeaderComponent,
    CardComponent
  ]
})
export class EpisodesPage implements OnInit {

  // ==========================================
  // INYECCIÓN DE DEPENDENCIAS
  // ==========================================

  private readonly episodeService = inject(EpisodeService);

  private readonly destroyRef = inject(DestroyRef);

  private readonly cdr = inject(ChangeDetectorRef);


  // ==========================================
  // ESTADOS DEL COMPONENTE
  // ==========================================

  episodes: Episode[] = [];

  searchTerm = '';

  errorMessage = '';

  isLoading = false;

  isSearching = false;

  skeletons = Array.from({ length: 6 });


  // ==========================================
  // PAGINACIÓN
  // ==========================================

  currentPage = 1;

  totalPages = 1;

  totalEpisodes = 0;

  searchingPage = 0;

  private requestedPage = 1;


  // ==========================================
  // CACHÉ DE PÁGINAS
  // ==========================================

  private readonly pageCache =
    new Map<number, Episode[]>();


  // ==========================================
  // RESULTADOS DE BÚSQUEDA
  // ==========================================

  private searchResults: Episode[] = [];


  // ==========================================
  // EVENTOS DEL BUSCADOR
  // ==========================================

  private readonly searchSubject =
    new Subject<string>();


  // ==========================================
  // CONSTRUCTOR
  // ==========================================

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
    this.loadFavorites();

    console.info('[EPISODES] Componente inicializado');

    this.initializeSearch();

    this.loadEpisodes(1);

  }


  // ==========================================
  // OBTENER PÁGINA DESDE CACHÉ O API
  // ==========================================

  private getPage(page: number): Observable<Episode[]> {

    const cachedPage = this.pageCache.get(page);

    // Si la página existe en memoria,
    // no realizamos una petición HTTP.

    if (cachedPage !== undefined) {

      console.info(
        `[CACHE] Página ${page} recuperada de memoria`
      );

      return of(cachedPage);

    }

    // Si no existe, consultamos la API.

    console.info(
      `[API] Solicitando página ${page}`
    );

    return this.episodeService
      .getAllEpisodes(page)
      .pipe(

        timeout(15000),

        map((response: ApiResponse<Episode>) => {

          if (
            !response ||
            !response.info ||
            !Array.isArray(response.results)
          ) {

            throw new Error(
              'Respuesta inválida de la API.'
            );

          }

          this.totalPages = response.info.pages;

          this.totalEpisodes = response.info.count;

          // Guardar los episodios en memoria.

          this.pageCache.set(
            page,
            response.results
          );

          console.info(
            `[API] Página ${page} cargada correctamente`
          );

          console.log(
            `[API] Episodios recibidos: ${response.results.length}`
          );

          this.showCache();

          return response.results;

        })

      );

  }


  // ==========================================
  // CARGAR EPISODIOS
  // ==========================================

  loadEpisodes(page: number = 1): void {

    if (
      this.isLoading ||
      this.isSearching ||
      this.destroyRef.destroyed
    ) {

      return;

    }

    this.requestedPage = page;

    this.isLoading = true;

    this.errorMessage = '';

    console.log(
      `[PAGINATION] Cargando página ${page}`
    );

    this.getPage(page)
      .pipe(

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.isLoading = false;

          if (!this.destroyRef.destroyed) {

            this.cdr.markForCheck();

          }

        })

      )
      .subscribe({

        next: (episodes: Episode[]) => {

          this.episodes = episodes;

          this.currentPage = page;

          console.info(
            `[PAGINATION] Página visible: ${page}`
          );

          this.cdr.markForCheck();

        },

        error: (error: unknown) => {

          this.handleError(error);

          this.cdr.markForCheck();

        }

      });

  }


  // ==========================================
  // CONFIGURAR BÚSQUEDA INTELIGENTE
  // ==========================================

  private initializeSearch(): void {

    this.searchSubject
      .pipe(

        switchMap((value: string) => {

          const term = this.normalizeText(value);

          // Si el usuario limpia el buscador,
          // cancelamos la búsqueda anterior.

          if (!term) {

            this.searchResults = [];

            this.isSearching = false;

            this.searchingPage = 0;

            this.cdr.markForCheck();

            return EMPTY;

          }

          this.isSearching = true;

          this.errorMessage = '';

          this.searchResults = [];

          this.searchingPage = 0;

          this.cdr.markForCheck();

          // Esperar 400 ms antes de buscar.

          return timer(400).pipe(

            switchMap(() => {

              return this.smartSearch(term);

            }),

            tap((results: Episode[]) => {

              this.searchResults = results;

              this.showResults(results);

              this.cdr.markForCheck();

            }),

            catchError((error: unknown) => {

              this.handleError(error);

              return EMPTY;

            }),

            finalize(() => {

              this.isSearching = false;

              this.searchingPage = 0;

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
  // EVENTO DEL BUSCADOR
  // ==========================================

  onSearch(value: string): void {

    this.searchTerm = value ?? '';

    console.log(
      '[SEARCH] Texto ingresado:',
      this.searchTerm
    );

    this.searchSubject.next(
      this.searchTerm
    );

  }


  // ==========================================
  // BÚSQUEDA INTELIGENTE
  // ==========================================

  private smartSearch(
    term: string
  ): Observable<Episode[]> {

    console.log(
      '========================================'
    );

    console.info(
      '[SMART SEARCH] Iniciando búsqueda inteligente'
    );

    console.log(
      '[SMART SEARCH] Término:',
      term
    );

    // PASO 1:
    // Buscar en todas las páginas almacenadas.

    const cachedEpisodes =
      this.getAllCachedEpisodes();

    const cachedResults =
      this.filterEpisodes(cachedEpisodes, term);

    console.log(
      '[SMART SEARCH] Episodios en memoria:',
      cachedEpisodes.length
    );

    console.log(
      '[SMART SEARCH] Coincidencias en memoria:',
      cachedResults.length
    );

    // PASO 2:
    // Si encontramos resultados, no consultamos
    // nuevamente la API.

    if (cachedResults.length > 0) {

      console.info(
        '[SMART SEARCH] Encontrado en caché'
      );

      console.info(
        '[SMART SEARCH] No se realizaron peticiones HTTP adicionales'
      );

      return of(cachedResults);

    }

    console.warn(
      '[SMART SEARCH] No hay coincidencias en memoria'
    );

    // PASO 3:
    // Buscar automáticamente en páginas pendientes.

    return this.searchNextPage(term, 1);

  }


  // ==========================================
  // BUSCAR RECURSIVAMENTE EN LAS PÁGINAS
  // ==========================================

  private searchNextPage(
    term: string,
    page: number
  ): Observable<Episode[]> {

    // Si superamos la cantidad de páginas,
    // finalizamos la búsqueda.

    if (page > this.totalPages) {

      console.warn(
        '[SMART SEARCH] Todas las páginas fueron revisadas'
      );

      console.warn(
        '[SMART SEARCH] No se encontraron coincidencias'
      );

      return of([]);

    }

    // Si la página ya está almacenada,
    // pasamos directamente a la siguiente.

    if (this.pageCache.has(page)) {

      console.log(
        `[SMART SEARCH] Página ${page} ya revisada en caché`
      );

      return this.searchNextPage(
        term,
        page + 1
      );

    }

    // Actualizar estado de búsqueda.

    this.searchingPage = page;

    this.cdr.markForCheck();

    console.info(
      `[SMART SEARCH] Buscando en página ${page}`
    );

    // Descargar la página pendiente.

    return this.getPage(page)
      .pipe(

        switchMap((episodes: Episode[]) => {

          const matches =
            this.filterEpisodes(episodes, term);

          console.log(
            `[SMART SEARCH] Página ${page}: ${matches.length} coincidencias`
          );

          // Si encontramos resultados,
          // detenemos la búsqueda.

          if (matches.length > 0) {

            console.info(
              `[SMART SEARCH] Resultados encontrados en página ${page}`
            );

            console.info(
              '[SMART SEARCH] Búsqueda finalizada'
            );

            return of(matches);

          }

          // Si no encontramos resultados,
          // consultamos la siguiente página.

          console.warn(
            `[SMART SEARCH] Sin resultados en página ${page}`
          );

          console.info(
            `[SMART SEARCH] Continuando con página ${page + 1}`
          );

          return this.searchNextPage(
            term,
            page + 1
          );

        })

      );

  }


  // ==========================================
  // OBTENER TODOS LOS EPISODIOS DE LA CACHÉ
  // ==========================================

  private getAllCachedEpisodes(): Episode[] {

    const uniqueEpisodes =
      new Map<number, Episode>();

    for (const episodes of this.pageCache.values()) {

      for (const episode of episodes) {

        uniqueEpisodes.set(
          episode.id,
          episode
        );

      }

    }

    return Array
      .from(uniqueEpisodes.values())
      .sort((a, b) => a.id - b.id);

  }


  // ==========================================
  // FILTRAR EPISODIOS
  // ==========================================

  private filterEpisodes(
    episodes: Episode[],
    term: string
  ): Episode[] {

    const normalizedTerm =
      this.normalizeText(term);

    if (!normalizedTerm) {

      return episodes;

    }

    return episodes.filter((episode: Episode) => {

      const name =
        this.normalizeText(episode.name);

      const code =
        this.normalizeText(episode.episode);

      const date =
        this.normalizeText(episode.air_date);

      const season =
        this.normalizeText(
          `temporada ${this.getSeasonNumber(episode.episode)}`
        );

      return (

        name.includes(normalizedTerm) ||

        code.includes(normalizedTerm) ||

        date.includes(normalizedTerm) ||

        season.includes(normalizedTerm)

      );

    });

  }


  // ==========================================
  // NORMALIZAR TEXTO
  // ==========================================

  private normalizeText(value: string): string {

    return (value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();

  }


  // ==========================================
  // RESULTADOS VISIBLES
  // ==========================================

  get filteredEpisodes(): Episode[] {

    if (!this.hasSearch) {

      return this.episodes;

    }

    return this.searchResults;

  }


  // ==========================================
  // VERIFICAR BÚSQUEDA ACTIVA
  // ==========================================

  get hasSearch(): boolean {

    return this.normalizeText(
      this.searchTerm
    ) !== '';

  }


  // ==========================================
  // TOTAL DE RESULTADOS
  // ==========================================

  get totalResults(): number {

    return this.filteredEpisodes.length;

  }


  // ==========================================
  // TOTAL DE PÁGINAS ALMACENADAS
  // ==========================================

  get cachedPages(): number {

    return this.pageCache.size;

  }


  // ==========================================
  // TOTAL DE EPISODIOS ALMACENADOS
  // ==========================================

  get totalCachedEpisodes(): number {

    return this.getAllCachedEpisodes().length;

  }


  // ==========================================
  // MOSTRAR CACHÉ EN CONSOLA
  // ==========================================

  private showCache(): void {

    console.info(
      '[CACHE] Estado actual de la memoria'
    );

    const information = Array
      .from(this.pageCache.entries())
      .sort(([a], [b]) => a - b)
      .map(([page, episodes]) => ({

        pagina: page,

        episodios: episodes.length,

        estado: 'Almacenada'

      }));

    console.table(information);

    console.log(
      '[CACHE] Total de páginas:',
      this.cachedPages
    );

    console.log(
      '[CACHE] Total de episodios:',
      this.totalCachedEpisodes
    );

  }


  // ==========================================
  // MOSTRAR RESULTADOS EN CONSOLA
  // ==========================================

  private showResults(
    episodes: Episode[]
  ): void {

    console.info(
      '[RESULTS] Total de coincidencias:',
      episodes.length
    );

    console.table(

      episodes.map(episode => ({

        id: episode.id,

        nombre: episode.name,

        codigo: episode.episode,

        fecha: episode.air_date

      }))

    );

    console.log(
      '========================================'
    );

  }


  // ==========================================
  // LIMPIAR BÚSQUEDA
  // ==========================================

  clearSearch(): void {

    this.searchTerm = '';

    this.searchResults = [];

    this.searchSubject.next('');

    console.info(
      '[SEARCH] Buscador limpiado'
    );

    console.info(
      '[CACHE] Las páginas descargadas permanecen en memoria'
    );

    this.cdr.markForCheck();

  }


  // ==========================================
  // PÁGINA ANTERIOR
  // ==========================================

  previousPage(): void {

    if (
      this.currentPage <= 1 ||
      this.isLoading ||
      this.isSearching ||
      this.hasSearch
    ) {

      return;

    }

    this.loadEpisodes(
      this.currentPage - 1
    );

  }


  // ==========================================
  // PÁGINA SIGUIENTE
  // ==========================================

  nextPage(): void {

    if (
      this.currentPage >= this.totalPages ||
      this.isLoading ||
      this.isSearching ||
      this.hasSearch
    ) {

      return;

    }

    this.loadEpisodes(
      this.currentPage + 1
    );

  }


  // ==========================================
  // REINTENTAR SOLICITUD
  // ==========================================

  retry(): void {

    if (this.hasSearch) {

      this.searchSubject.next(
        this.searchTerm
      );

      return;

    }

    this.loadEpisodes(
      this.requestedPage
    );

  }


  // ==========================================
  // OBTENER NÚMERO DE TEMPORADA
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

    return colors[
      this.getSeasonNumber(code)
    ] || '#97ce4c';

  }


  // ==========================================
  // GESTOR DE ERRORES
  // ==========================================

  private handleError(error: unknown): void {

    console.error(
      '[ERROR] Detalle completo:',
      error
    );

    if (error instanceof TimeoutError) {

      this.errorMessage =
        'La API tardó demasiado en responder.';

      return;

    }

    if (error instanceof HttpErrorResponse) {

      console.error(
        '[HTTP] Código:',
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
            'No tienes autorización.';

          break;

        case 403:

          this.errorMessage =
            'La API rechazó la solicitud.';

          break;

        case 404:

          this.errorMessage =
            'No se encontraron episodios.';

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