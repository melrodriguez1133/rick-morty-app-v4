
import { Component, OnInit, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  IonContent,
  IonIcon,
  IonSkeletonText
} from '@ionic/angular';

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
  // OBTENER PERSONAJES
  // ==========================================

  loadCharacters(): void {

    // Evitar solicitudes simultáneas
    if (this.isLoading) return;

    this.isLoading = true;
    this.errorMessage = '';

    console.log('[Characters] Iniciando solicitud');

    this.characterService.getAllCharacters()
      .pipe(

        // Tiempo máximo de espera
        timeout(15000),

        // Cancelar suscripción al destruir la página
        takeUntilDestroyed(this.destroyRef),

        // Finalizar la carga incluso si existe un error
        finalize(() => {

          this.isLoading = false;

          console.log('[Characters] Solicitud finalizada');

        })

      )
      .subscribe({

        next: (response: ApiResponse<Character>) => {

          console.log(
            '[Characters] Respuesta recibida:',
            response
          );

          this.characters = response.results ?? [];

        },

        error: (error) => {

          console.error(
            '[Characters] Error:',
            error
          );

          this.errorMessage = this.getErrorMessage(error);

        }

      });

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
      'poopybutthole': 'Poopybutthole'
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
