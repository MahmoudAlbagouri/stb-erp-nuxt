<!-- ملاحظات المراجعة: ما يمنع الاعتماد، وما يُراجع قبله -->
<template>
  <div
    v-for="group in groups"
    :key="group.title"
    class="entry-review"
    :class="{ 'is-blocker': group.blocker }"
  >
    <strong>{{ group.title }}</strong>
    <template v-for="note in group.notes" :key="note.key">
      <button v-if="note.line != null" type="button" @click="emit('go', note.line)">
        {{ note.text }}
      </button>
      <span v-else>{{ note.text }}</span>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  blockers?: EntryNote[];
  warnings?: EntryNote[];
}>();
const emit = defineEmits<{ go: [line: number] }>();

const groups = computed(() =>
  [
    {
      title: "لا يمكن الاعتماد قبل إكمال:",
      blocker: true,
      notes: props.blockers ?? [],
    },
    { title: "راجع قبل الاعتماد:", blocker: false, notes: props.warnings ?? [] },
  ].filter((group) => group.notes.length),
);
</script>
