<!----------------------------------------------------------------------------------------------------------------------
  -- Weapons Card
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <RpgkCard id="coc-weapons-block" :class="{ readonly: readonly }" fill no-body>
        <!-- Header -->
        <template #header>
            <div class="d-flex">
                <h5 class="align-items-center d-flex text-nowrap m-0 me-2 flex-grow-0 flex-shrink-0 w-auto">
                    <Fa class="me-1" icon="crosshairs" />
                    <span class="d-none d-md-inline">Weapons</span>
                </h5>
                <div v-if="!readonly" class="ms-auto">
                    <BButton size="sm" style="margin-bottom: 1px;" @click="openEditModal()">
                        <Fa icon="edit" fixed-width />
                        <span class="d-none d-md-inline">Edit</span>
                    </BButton>
                </div>
            </div>
        </template>

        <!-- Card Body -->
        <div v-if="character.details.weapons.length === 0" class="text-center text-muted p-3">
            No Weapons.
        </div>
        <div v-else class="table-responsive">
            <table class="table table-sm table-striped mb-0 text-nowrap">
                <thead>
                    <tr>
                        <th>
                            Name
                        </th>
                        <th>
                            Skill
                        </th>
                        <th class="text-center">
                            Damage
                        </th>
                        <th class="text-center">
                            Range
                        </th>
                        <th class="text-center">
                            Attacks
                        </th>
                        <th class="text-center">
                            Ammo
                        </th>
                        <th class="text-center">
                            Malf.
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="weapon in character.details.weapons" :key="weapon.name">
                        <td>
                            {{ weapon.name }}
                        </td>
                        <td>
                            <BButton
                                v-if="!readonly && findSkill(weapon)"
                                size="sm"
                                variant="outline-secondary"
                                class="py-0"
                                :title="`Roll ${ weapon.skill } to attack with ${ weapon.name }`"
                                @click="onRoll(weapon)"
                            >
                                <Fa icon="dice" />
                                {{ weapon.skill }} {{ getSkillValue(weapon) }}
                            </BButton>
                            <span v-else class="text-muted">{{ weapon.skill }}</span>
                        </td>
                        <td class="text-center">
                            <BButton
                                v-if="!readonly"
                                size="sm"
                                variant="outline-secondary"
                                class="py-0"
                                :title="`Roll damage for ${ weapon.name }`"
                                @click="emit('damage', formatDamage(weapon.damage, damageBonus), `${ weapon.name } damage`)"
                            >
                                <Fa icon="dice-d6" />
                                {{ formatDamage(weapon.damage, damageBonus) }}
                            </BButton>
                            <span v-else>{{ formatDamage(weapon.damage, damageBonus) }}</span>
                        </td>
                        <td class="text-center">
                            {{ weapon.range }}
                        </td>
                        <td class="text-center">
                            {{ weapon.attacks }}
                        </td>
                        <td class="text-center">
                            {{ weapon.ammo ?? '—' }}
                        </td>
                        <td class="text-center">
                            {{ weapon.malfunction ?? '—' }}
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- Edit Modal -->
        <EditWeaponsModal ref="editWeaponsModal" @save="onEditSave" />
    </RpgkCard>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, ref } from 'vue';
    import { storeToRefs } from 'pinia';

    // Models
    import type { Character } from '@rpgk/core';
    import type { CoCRollRequest, CoCSkill, CoCSystemDetails, CoCWeapon } from '../../models.ts';

    // Engines
    import { calculateSkillValue, formatDamage, getDamageBonus } from '../../engines/derivedStats.ts';

    // Stores
    import { useCharacterStore } from '@client/lib/resource-access/stores/characters';

    // Components
    import RpgkCard from '@client/components/ui/rpgkCard.vue';
    import EditWeaponsModal from './modals/editWeaponsModal.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        readonly : boolean;
    }

    const props = defineProps<Props>();

    interface Events
    {
        (e : 'save') : void;
        (e : 'roll', request : CoCRollRequest) : void;
        (e : 'damage', expression : string, name : string) : void;
    }

    const emit = defineEmits<Events>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const { current } = storeToRefs(useCharacterStore());
    const editWeaponsModal = ref<InstanceType<typeof EditWeaponsModal> | null>(null);

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const character = computed<Character<CoCSystemDetails>>(() => current.value as any);
    const readonly = computed(() => props.readonly);
    const damageBonus = computed(() => getDamageBonus(character.value.details.characteristics).bonus);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function openEditModal() : void
    {
        editWeaponsModal.value?.show(character.value);
    }

    // Weapons name their skill as free text, so the match forgives case and stray spaces.
    function findSkill(weapon : CoCWeapon) : CoCSkill | undefined
    {
        const wanted = weapon.skill.trim().toLowerCase();
        return character.value.details.skills.find((skill) => skill.name.trim().toLowerCase() === wanted);
    }

    function getSkillValue(weapon : CoCWeapon) : number
    {
        const skill = findSkill(weapon);
        return skill ? calculateSkillValue(skill, character.value.details.characteristics) : 0;
    }

    function onRoll(weapon : CoCWeapon) : void
    {
        const skill = findSkill(weapon);
        if(skill)
        {
            const request : CoCRollRequest = {
                name: skill.name,
                target: getSkillValue(weapon),
                skillName: skill.name,
            };

            emit('roll', request);
        }
    }

    function onEditSave(weapons : CoCWeapon[]) : void
    {
        character.value.details.weapons = weapons;
        emit('save');
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
