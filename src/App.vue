<script setup lang="ts">
import { ref, watch } from "vue";
import { add, type Todo } from "./todos";
import { actions } from "./actions";

const items = ref<Todo[]>(JSON.parse(localStorage.getItem("todos") ?? "[]"));
const title = ref("");
watch(items, (value) => localStorage.setItem("todos", JSON.stringify(value)), {
  deep: true,
});
function submit() {
  add(items.value, title.value);
  title.value = "";
}
</script>
<template>
  <main>
    <header>
      <span>FIELD NOTES / 01</span
      ><span>{{ items.filter((item) => !item.done).length }} left</span>
    </header>
    <h1>Little list<span>.</span></h1>
    <form @submit.prevent="submit">
      <input
        aria-label="New todo"
        v-model="title"
        placeholder="What needs doing?"
      />
      <button>Add</button>
    </form>
    <ul>
      <li v-for="(item, index) in items" :key="index">
        <label
          ><input type="checkbox" v-model="item.done" /><span>{{
            item.title
          }}</span></label
        >
      </li>
    </ul>
    <footer>
      <button
        v-for="action in actions(items)"
        :key="action.label"
        @click="items = action.apply(items)"
      >
        {{ action.label }}
      </button>
    </footer>
  </main>
</template>
<style>
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  color: #163b35;
  background:
    radial-gradient(#bed1c6 1px, transparent 1px) 0 0/19px 19px,
    #f2f5ee;
  font: 18px system-ui;
}
main {
  width: min(500px, 92vw);
  margin: 9vh auto;
  padding: clamp(20px, 5vw, 40px);
  background: #fffef8;
  box-shadow:
    0 10px 40px #173a3115,
    0 2px 3px #172a3012;
  border: 1px solid #d5dfd3;
  border-radius: 20px;
}
header {
  display: flex;
  justify-content: space-between;
  font: bold 12px monospace;
  letter-spacing: 0.08em;
}
h1 {
  font: bold 50px Georgia;
  margin: 25px 0;
}
h1 span {
  color: #f57545;
}
form {
  display: flex;
  gap: 6px;
}
input,
button {
  font: inherit;
  border: 1px solid #b5c5b8;
  border-radius: 8px;
  padding: 12px;
  min-width: 0;
}
form input {
  flex: 1;
}
button {
  color: white;
  background: #196553;
  cursor: pointer;
  border: none;
}
footer button {
  font-size: 15px;
  background: #dff4e9;
  color: #174e40;
}
ul {
  list-style: none;
  padding: 0;
}
li {
  border-bottom: 1px solid #dde4de;
}
label {
  display: flex;
  gap: 0.7em;
  padding: 14px 0;
  align-items: center;
  overflow-wrap: anywhere;
  cursor: pointer;
}
input[type="checkbox"] {
  accent-color: #196553;
  width: 19px;
  height: 19px;
}
input:checked + span {
  text-decoration: line-through;
  color: #62766e;
}
</style>
