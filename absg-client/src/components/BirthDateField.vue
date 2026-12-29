<template>
  <v-text-field
    :model-value="inputValue"
    type="date"
    label="Date de naissance *"
    min="1900-01-01"
    :max="today"
    :rules="rules"
    :hint="hint"
    :persistent-hint="!!hint"
    @update:model-value="onInput"
  />
</template>

<script>
import { format } from 'date-fns';
import { fromDateInput, isPartialBirthDate, toDateInput, validateBirthDate } from '../middleware/birthDateHelper';

export default {
  props: {
    // Date au format enregistré en base : YYYY.MM.DD
    modelValue: {
      type: String,
      default: null
    }
  },
  emits: ['update:modelValue'],
  data() {
    return {
      today: format(new Date(), 'yyyy-MM-dd'),
      rules: [v => validateBirthDate(v, this.modelValue, this.today)]
    };
  },
  computed: {
    inputValue() {
      return toDateInput(this.modelValue);
    },
    hint() {
      return isPartialBirthDate(this.modelValue) ? `Date incomplète enregistrée : ${this.modelValue}` : '';
    }
  },
  methods: {
    onInput(value) {
      // Une date partielle est conservée tant qu'aucune date complète n'est saisie
      if (!value && isPartialBirthDate(this.modelValue)) return;
      this.$emit('update:modelValue', fromDateInput(value));
    }
  }
};
</script>
