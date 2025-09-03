import { SlashCommandBuilder } from 'discord.js';
import { rosterToCandidates } from '../draft-engine.js';

export default {
	data: new SlashCommandBuilder()
		.setName('fusedraft')
		.setDescription("Use no arguments and I'll explain how I work.")
    .addStringOption(option => option
      .setName("parent_list")
      .setDescription("List potential parents by name or ID, separated by commas.")
    ),
	async execute(interaction) {
    let args = interaction.options.getString("parent_list")?.split(",").map(s=>s.trim());

    let reply;
    if (!args) {
      reply = "I fuse Pokemon together!\n\nList any number of Pokemon with the `parent_list` command, separated by commas. You can use their names or their IF Pokedex IDs. (Heads up, IF Pokedex IDs are different from National Pokedex IDs.)\n\nI'll give you back three random fusions!";
    } else if (args.length <= 1) {
      reply = "You need to give me multiple names or IF Pokedex IDs, separated by commas."
    } else {
      reply = await rosterToCandidates(args);
    }
    if (Array.isArray(reply)) {
      await interaction.reply({embeds: reply});
      // await interaction.reply(reply[0]);
      //for (let i=1; i<reply.length; i++) await interaction.followUp(reply[i]);
    } else {
      await interaction.reply(reply);
    }
	},
};