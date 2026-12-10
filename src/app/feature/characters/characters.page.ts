import {
  Component,
  OnInit,
  DestroyRef,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

// COMPONENTES IONIC
import {
  IonContent,
  IonIcon,
  IonSkeletonText,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonSpinner
} from '@ionic/angular';

import type {
  InfiniteScrollCustomEvent
} from '@ionic/angular';

// ICONOS
import { addIcons } from 'ionicons';

import {
  searchOutline,
  closeOutline,
  refreshOutline,
  alertCircleOutline,
  planetOutline,
  maleOutline,
  femaleOutline,
  maleFemaleOutline,
  helpCircleOutline
} from 'ionicons/icons';

// RXJS
import {
  Subject,
  debounceTime,
  finalize,
  timeout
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
  CharacterService
} from '../../core/services/character';

// MODELOS
import {
  Character
} from '../../core/models/character.model';

import {
  ApiResponse
} from '../../core/models/api-response.model';

import { CardComponent } from '../../shared/components/card/card.component';

import type {
  FavoriteType,
  FavoriteChange
} from '../../shared/components/card/card.component';
type CharacterFilter = 'all' | 'Alive' | 'Dead' | 'unknown';

@Component({
  selector: 'app-characters',
  templateUrl: './characters.page.html',
  styleUrls: ['./characters.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonIcon,
    IonSkeletonText,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonSpinner,
    HeaderComponent,
    CardComponent
  ]
})
export class CharactersPage implements OnInit {

  private readonly destroyRef = inject(DestroyRef);

  // ==========================================
  // BUSCADOR REACTIVO
  // ==========================================

  private readonly searchSubject = new Subject<string>();

  private destroyed = false;

  private searchPending = false;

  isSearching = false;

  searchTerm = '';

  // ==========================================
  // ESTADOS DE LA PÁGINA
  // ==========================================

  characters: Character[] = [];

  isLoading = false;

  errorMessage = '';

  selectedStatus: CharacterFilter = 'all';

  skeletonItems = [1, 2, 3, 4, 5, 6];

  // ==========================================
  // PAGINACIÓN
  // ==========================================

  currentPage = 0;

  totalPages = 1;

  totalCharacters = 0;

  isLoadingMore = false;

  loadMoreError = '';

  // ==========================================
  // FILTROS
  // ==========================================

  filters: {
    label: string;
    value: CharacterFilter;
  }[] = [
    {
      label: 'Todos',
      value: 'all'
    },
    {
      label: 'Vivos',
      value: 'Alive'
    },
    {
      label: 'Muertos',
      value: 'Dead'
    },
    {
      label: 'Otros',
      value: 'unknown'
    }
  ];

  // ==========================================
  // CONSTRUCTOR
  // ==========================================

  constructor(
    private characterService: CharacterService
  ) {

    addIcons({
      searchOutline,
      closeOutline,
      refreshOutline,
      alertCircleOutline,
      planetOutline,
      maleOutline,
      femaleOutline,
      maleFemaleOutline,
      helpCircleOutline
    });

    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
    });

  }

  // ==========================================
  // CICLO DE VIDA
  // ==========================================

  ngOnInit(): void {
    this.loadFavorites();

    this.initializeSearch();

    this.loadCharacters();

  }

  // ==========================================
  // CONFIGURAR BUSCADOR REACTIVO
  // ==========================================

  private initializeSearch(): void {

    this.searchSubject
      .pipe(
        debounceTime(300),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {

        this.searchPending = false;

        this.searchCharacters();

      });

  }

  // ==========================================
  // EVENTO DEL BUSCADOR
  // ==========================================

  onSearch(value: string): void {

    this.searchTerm = value ?? '';

    this.searchPending = true;

    // Detener la búsqueda automática anterior.
    // La petición que esté en curso puede terminar
    // y sus resultados se conservarán en caché.

    this.isSearching = false;

    this.searchSubject.next(this.searchTerm);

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
  // VERIFICAR CRITERIOS ACTIVOS
  // ==========================================

  get hasActiveCriteria(): boolean {

    return (
      this.normalizeText(this.searchTerm) !== '' ||
      this.selectedStatus !== 'all'
    );

  }

  // ==========================================
  // FILTRAR PERSONAJES EN CACHÉ
  // ==========================================

  get filteredCharacters(): Character[] {

    const search = this.normalizeText(
      this.searchTerm
    );

    return this.characters.filter(character => {

      const name = this.normalizeText(
        character.name
      );

      const species = this.normalizeText(
        character.species
      );

      const translatedSpecies = this.normalizeText(
        this.translateSpecies(character.species)
      );

      const matchesSearch =
        name.includes(search) ||
        species.includes(search) ||
        translatedSpecies.includes(search);

      const matchesStatus =
        this.selectedStatus === 'all' ||
        character.status.toLowerCase() ===
          this.selectedStatus.toLowerCase();

      return matchesSearch && matchesStatus;

    });

  }

  // ==========================================
  // BÚSQUEDA INTELIGENTE
  // ==========================================

  searchCharacters(): void {

    if (this.destroyed || this.searchPending) {
      return;
    }

    // No existe ningún criterio de búsqueda.

    if (!this.hasActiveCriteria) {

      this.isSearching = false;

      return;

    }

    // Primero buscar en los personajes cargados.

    const results = this.filteredCharacters;

    console.log(
      '[Smart Search] Criterio:',
      this.searchTerm
    );

    console.log(
      '[Smart Search] Resultados en caché:',
      results.length
    );

    // Si existen coincidencias, detener la
    // carga automática de páginas.

    if (results.length > 0) {

      this.isSearching = false;

      return;

    }

    // Si llegamos al final de la API,
    // la búsqueda ha terminado.

    if (
      !this.hasMorePages ||
      this.errorMessage ||
      this.loadMoreError
    ) {

      this.isSearching = false;

      return;

    }

    // Si existe una petición activa, esperar
    // a que termine antes de continuar.

    this.isSearching = true;

    if (this.isLoading || this.isLoadingMore) {
      return;
    }

    // No encontramos coincidencias en caché.
    // Consultar automáticamente otra página.

    console.log(
      '[Smart Search] Buscando en la página:',
      this.currentPage + 1
    );

    this.loadMoreCharacters();

  }

  // ==========================================
  // CARGAR PRIMERA PÁGINA
  // ==========================================

  loadCharacters(): void {

    if (
      this.destroyed ||
      this.isLoading ||
      this.isLoadingMore
    ) {
      return;
    }

    this.isLoading = true;

    this.isSearching = false;

    this.errorMessage = '';

    this.loadMoreError = '';

    this.currentPage = 0;

    this.totalPages = 1;

    this.totalCharacters = 0;

    this.characters = [];

    console.log(
      '[Characters] Cargando primera página'
    );

    this.characterService
      .getAllCharacters(1)
      .pipe(

        timeout(15000),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.isLoading = false;

          if (!this.destroyed) {

            this.searchCharacters();

          }

        })

      )
      .subscribe({

        next: (response: ApiResponse<Character>) => {

          this.characters = response.results ?? [];

          this.currentPage = 1;

          this.totalPages = response.info.pages;

          this.totalCharacters = response.info.count;

          console.log(
            '[Characters] Personajes cargados:',
            this.characters.length
          );

        },

        error: (error) => {

          console.error(
            '[Characters] Error:',
            error
          );

          this.errorMessage =
            this.getErrorMessage(error);

          this.isSearching = false;

        }

      });

  }

  // ==========================================
  // INFINITE SCROLL + CARGA INTELIGENTE
  // ==========================================

  loadMoreCharacters(
    event?: InfiniteScrollCustomEvent
  ): void {

    // Evitar solicitudes simultáneas.

    if (
      this.destroyed ||
      this.isLoading ||
      this.isLoadingMore ||
      !this.hasMorePages ||
      !!this.errorMessage
    ) {

      void event?.target.complete();

      return;

    }

    this.isLoadingMore = true;

    this.loadMoreError = '';

    const nextPage = this.currentPage + 1;

    console.log(
      '[Pagination] Cargando página:',
      nextPage
    );

    this.characterService
      .getAllCharacters(nextPage)
      .pipe(

        timeout(15000),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.isLoadingMore = false;

          void event?.target.complete();

          // Volver a evaluar la búsqueda después
          // de recibir una nueva página.

          if (!this.destroyed) {

            this.searchCharacters();

          }

        })

      )
      .subscribe({

        next: (response: ApiResponse<Character>) => {

          // Guardar los personajes anteriores
          // y los nuevos evitando duplicados.

          const cache = new Map<number, Character>();

          for (const character of this.characters) {

            cache.set(character.id, character);

          }

          for (const character of response.results ?? []) {

            cache.set(character.id, character);

          }

          this.characters = Array.from(
            cache.values()
          );

          // Actualizar paginación únicamente
          // cuando la solicitud sea exitosa.

          this.currentPage = nextPage;

          this.totalPages = response.info.pages;

          this.totalCharacters = response.info.count;

          console.log(
            '[Pagination] Página actual:',
            this.currentPage
          );

          console.log(
            '[Cache] Personajes acumulados:',
            this.characters.length
          );

        },

        error: (error) => {

          console.error(
            '[Pagination] Error:',
            error
          );

          this.loadMoreError =
            this.getErrorMessage(error);

          this.isSearching = false;

        }

      });

  }

  // ==========================================
  // VERIFICAR SI EXISTEN MÁS PÁGINAS
  // ==========================================

  get hasMorePages(): boolean {

    return this.currentPage < this.totalPages;

  }

  // ==========================================
  // VERIFICAR BÚSQUEDA EN PROCESO
  // ==========================================

  get isSearchInProgress(): boolean {

    return this.hasActiveCriteria && (
      this.searchPending ||
      this.isSearching ||
      this.isLoadingMore
    );

  }

  // ==========================================
  // CAMBIAR FILTRO
  // ==========================================

  setFilter(status: CharacterFilter): void {

    this.selectedStatus = status;

    this.searchCharacters();

  }

  // ==========================================
  // LIMPIAR BUSCADOR
  // ==========================================

  clearSearch(): void {

    this.searchTerm = '';

    this.isSearching = false;

    this.searchPending = false;

    // Conservar todos los personajes en caché.

    this.searchSubject.next('');

    this.searchCharacters();

  }

  // ==========================================
  // REINICIAR FILTROS
  // ==========================================

  resetFilters(): void {

    this.searchTerm = '';

    this.selectedStatus = 'all';

    this.isSearching = false;

    this.searchPending = false;

    this.searchSubject.next('');

  }

  // ==========================================
  // REINTENTAR CARGA
  // ==========================================

  retryLoadMore(): void {

    this.loadMoreError = '';

    this.loadMoreCharacters();

  }

  // ==========================================
  // CLASE CSS SEGÚN ESTADO
  // ==========================================

  getStatusClass(status: string): string {

    switch (status.toLowerCase()) {

      case 'alive':
        return 'status-alive';

      case 'dead':
        return 'status-dead';

      default:
        return 'status-unknown';

    }

  }

  // ==========================================
  // TRADUCIR ESTADO
  // ==========================================

  translateStatus(status: string): string {

    const translations: Record<string, string> = {

      alive: 'Vivo',
      dead: 'Muerto',
      unknown: 'Desconocido'

    };

    return translations[
      status.toLowerCase()
    ] ?? status;

  }

  // ==========================================
  // TRADUCIR ESPECIE
  // ==========================================

  translateSpecies(species: string): string {

    const translations: Record<string, string> = {

      human: 'Humano',
      alien: 'Alienígena',
      humanoid: 'Humanoide',
      animal: 'Animal',
      robot: 'Robot',
      cronenberg: 'Cronenberg',
      mythological: 'Mitológico',
      disease: 'Enfermedad',
      unknown: 'Desconocido',
      poopybutthole: 'Poopybutthole'

    };

    return translations[
      species.toLowerCase()
    ] ?? species;

  }

  // ==========================================
  // TRADUCIR GÉNERO
  // ==========================================

  translateGender(gender: string): string {

    const translations: Record<string, string> = {

      male: 'Masculino',
      female: 'Femenino',
      genderless: 'Sin género',
      unknown: 'Desconocido'

    };

    return translations[
      gender.toLowerCase()
    ] ?? gender;

  }

  // ==========================================
  // ICONO SEGÚN GÉNERO
  // ==========================================

  getGenderIcon(gender: string): string {

    switch (gender.toLowerCase()) {

      case 'male':
        return 'male-outline';

      case 'female':
        return 'female-outline';

      case 'genderless':
        return 'male-female-outline';

      default:
        return 'help-circle-outline';

    }

  }

  // ==========================================
  // GESTOR DE ERRORES
  // ==========================================

  private getErrorMessage(error: any): string {

    if (error?.name === 'TimeoutError') {

      return 'El servidor está tardando demasiado en responder. Inténtalo nuevamente.';

    }

    switch (error?.status) {

      case 0:
        return 'No se pudo conectar con el servidor. Verifica tu conexión a internet.';

      case 400:
        return 'La solicitud contiene datos incorrectos.';

      case 401:
        return 'No tienes autorización para acceder.';

      case 403:
        return 'El acceso a este recurso está restringido.';

      case 404:
        return 'No se encontraron los personajes solicitados.';

      case 429:
        return 'Demasiadas solicitudes. Inténtalo más tarde.';

      case 500:
      case 502:
      case 503:
        return 'El servidor presenta problemas. Inténtalo más tarde.';

      default:
        return error?.message ||
          'Ocurrió un error inesperado.';

    }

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