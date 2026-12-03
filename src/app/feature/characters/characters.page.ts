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
  IonInfiniteScrollContent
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
import { finalize, timeout } from 'rxjs';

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
    HeaderComponent
  ]
})
export class CharactersPage implements OnInit {

  private readonly destroyRef = inject(DestroyRef);

  // ==========================================
  // ESTADOS DE LA PÁGINA
  // ==========================================

  characters: Character[] = [];

  isLoading: boolean = false;

  errorMessage: string = '';

  searchTerm: string = '';

  selectedStatus: CharacterFilter = 'all';

  skeletonItems: number[] = [1, 2, 3, 4, 5, 6];


  // ==========================================
  // PAGINACIÓN
  // ==========================================

  currentPage: number = 1;

  totalPages: number = 1;

  totalCharacters: number = 0;

  isLoadingMore: boolean = false;

  loadMoreError: string = '';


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

  }


  // ==========================================
  // CICLO DE VIDA
  // ==========================================

  ngOnInit(): void {

    this.loadCharacters();

  }


  // ==========================================
  // CARGAR PRIMERA PÁGINA
  // ==========================================

  loadCharacters(): void {

    if (this.isLoading || this.isLoadingMore) {
      return;
    }

    // Reiniciar estados
    this.isLoading = true;
    this.errorMessage = '';
    this.loadMoreError = '';

    // Reiniciar paginación
    this.currentPage = 1;
    this.totalPages = 1;
    this.totalCharacters = 0;

    this.characters = [];

    console.log('[Characters] Cargando primera página');

    this.characterService
      .getAllCharacters(this.currentPage)
      .pipe(

        timeout(15000),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          this.isLoading = false;

          console.log(
            '[Characters] Solicitud finalizada'
          );

        })

      )
      .subscribe({

        next: (response: ApiResponse<Character>) => {

          // Guardar personajes
          this.characters = response.results ?? [];

          // Guardar información de paginación
          this.totalPages = response.info.pages;

          this.totalCharacters = response.info.count;

          console.log(
            '[Characters] Página actual:',
            this.currentPage
          );

          console.log(
            '[Characters] Total de páginas:',
            this.totalPages
          );

          console.log(
            '[Characters] Total de personajes:',
            this.totalCharacters
          );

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

        }

      });

  }


  // ==========================================
  // INFINITE SCROLL
  // ==========================================

  loadMoreCharacters(
    event?: InfiniteScrollCustomEvent
  ): void {

    // Evitar solicitudes simultáneas
    if (
      this.isLoading ||
      this.isLoadingMore ||
      this.currentPage >= this.totalPages
    ) {

      void event?.target.complete();

      return;

    }

    this.isLoadingMore = true;

    this.loadMoreError = '';

    // Calcular siguiente página
    const nextPage = this.currentPage + 1;

    console.log(
      '[Infinite Scroll] Cargando página:',
      nextPage
    );

    this.characterService
      .getAllCharacters(nextPage)
      .pipe(

        timeout(15000),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {

          // Finalizar estado de carga
          this.isLoadingMore = false;

          // Finalizar animación de Ionic
          void event?.target.complete();

        })

      )
      .subscribe({

        next: (response: ApiResponse<Character>) => {

          // Agregar nuevos personajes
          this.characters = [
            ...this.characters,
            ...response.results
          ];

          // Actualizar página actual
          this.currentPage = nextPage;

          // Actualizar información de paginación
          this.totalPages = response.info.pages;

          this.totalCharacters = response.info.count;

          console.log(
            '[Infinite Scroll] Página actual:',
            this.currentPage
          );

          console.log(
            '[Infinite Scroll] Personajes cargados:',
            this.characters.length
          );

        },

        error: (error) => {

          console.error(
            '[Infinite Scroll] Error:',
            error
          );

          this.loadMoreError =
            this.getErrorMessage(error);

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
  // BUSCADOR Y FILTROS
  // ==========================================

  get filteredCharacters(): Character[] {

    const search = this.searchTerm
      .trim()
      .toLowerCase();

    return this.characters.filter(character => {

      const matchesSearch =
        character.name.toLowerCase().includes(search) ||
        character.species.toLowerCase().includes(search) ||
        this.translateSpecies(character.species)
          .toLowerCase()
          .includes(search);

      const matchesStatus =
        this.selectedStatus === 'all' ||
        character.status.toLowerCase() ===
          this.selectedStatus.toLowerCase();

      return matchesSearch && matchesStatus;

    });

  }


  setFilter(status: CharacterFilter): void {

    this.selectedStatus = status;

  }


  clearSearch(): void {

    this.searchTerm = '';

  }


  resetFilters(): void {

    this.searchTerm = '';

    this.selectedStatus = 'all';

  }


  // ==========================================
  // CLASES CSS SEGÚN ESTADO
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

    return translations[status.toLowerCase()] ?? status;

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

    return translations[species.toLowerCase()] ?? species;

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

    return translations[gender.toLowerCase()] ?? gender;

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
  // MANEJO DE ERRORES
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
          'Ocurrió un error inesperado al cargar los personajes.';

    }

  }

}