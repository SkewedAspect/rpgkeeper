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
                        <td class="text-wrap">
                            {{ weapon.name }}
                        </td>
                        <td>
                            <BButton
                                v-if="!readonly && getAttack(weapon)"
                                size="sm"
                                variant="outline-secondary"
                                class="py-0"
                                :title="getAttackTitle(weapon)"
                                @click="onRoll(weapon)"
                            >
                                <Fa icon="dice" />
                                {{ weapon.skill }} {{ getAttack(weapon)?.target }}
                            </BButton>
                            <span v-else class="text-muted">{{ weapon.skill }}</span>
                        </td>
                        <td class="text-center">
                            <template v-for="(part, index) in getDamageParts(weapon)" :key="index">
                                <span v-if="index > 0" class="text-muted mx-1">/</span>
                                <BButton
                                    v-if="!readonly && part.expression"
                                    size="sm"
                                    variant="outline-secondary"
                                    class="py-0"
                                    :title="`Roll ${ part.text } damage for ${ weapon.name }`"
                                    @click="emit('damage', part.expression, `${ weapon.name } damage`)"
                                >
                                    <Fa icon="dice-d6" />
                                    {{ part.text }}
                                </BButton>
                                <span v-else>{{ part.text }}</span>
                            </template>
                        </td>
                        <td class="text-center">
                            {{ formatRange(weapon.range, character.details.characteristics) }}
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
    import type { CoCDamagePart, CoCRollRequest, CoCSystemDetails, CoCWeapon } from '../../models.ts';

    // Engines
    import {
        calculateSkillBase,
        calculateSkillValue,
        formatRange,
        getDamageBonus,
        listDamageParts,
    } from '../../engines/derivedStats.ts';
    import { findKnownSkill, findSkill } from '../../engines/skills.ts';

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

    /**
     * What to roll to attack with a weapon: the investigator's own skill if they have it, and otherwise the base
     * chance anyone has with it. An untrained roll names no skill, since it can't earn a tick on a skill the sheet
     * doesn't have.
     */
    function getAttack(weapon : CoCWeapon) : CoCRollRequest | undefined
    {
        const { skills, characteristics } = character.value.details;

        const skill = findSkill(skills, weapon.skill);
        if(skill)
        {
            return { name: skill.name, target: calculateSkillValue(skill, characteristics), skillName: skill.name };
        }

        const known = findKnownSkill(weapon.skill);
        return known ? { name: known.name, target: calculateSkillBase(known, characteristics) } : undefined;
    }

    function getAttackTitle(weapon : CoCWeapon) : string
    {
        const untrained = getAttack(weapon)?.skillName ? '' : ' (not on the sheet, so at its base chance)';
        return `Roll ${ weapon.skill } to attack with ${ weapon.name }${ untrained }`;
    }

    function getDamageParts(weapon : CoCWeapon) : CoCDamagePart[]
    {
        return listDamageParts(weapon.damage, damageBonus.value);
    }

    function onRoll(weapon : CoCWeapon) : void
    {
        const request = getAttack(weapon);
        if(request)
        {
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
