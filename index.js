const { 
    Client, 
    GatewayIntentBits, 
    ChannelType, 
    PermissionsBitField, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    EmbedBuilder,
    StringSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
require('dotenv').config();

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// --- SABİT ID'LER ---
const JOIN_TO_CREATE_ID = '1485404137293348904'; 
const CATEGORY_ID = '1485404088110809288';

// Rastgele emojiler listesi
const randomEmojis = ['⭐', '🔥', '👑', '💎', '⚡', '🌌', '🍀', '🧿', '🛡️', '⚔️'];

client.once('ready', () => {
    console.log(`🚀 BlackWell Ses Sistemi Aktif: ${client.user.tag}`);
    console.log(`📊 Sunucu sayısı: ${client.guilds.cache.size}`);
});

client.on('voiceStateUpdate', async (oldState, newState) => {
    if (newState.channelId === JOIN_TO_CREATE_ID) {
        const user = newState.member.user;
        const guild = newState.guild;
        const selectedEmoji = randomEmojis[Math.floor(Math.random() * randomEmojis.length)];

        try {
            const channel = await guild.channels.create({
                name: `${selectedEmoji}┃${user.username}`,
                type: ChannelType.GuildVoice,
                parent: CATEGORY_ID,
                permissionOverwrites: [
                    { id: guild.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.Connect] },
                    { id: user.id, allow: [PermissionsBitField.Flags.ManageChannels, PermissionsBitField.Flags.MoveMembers, PermissionsBitField.Flags.ManageRoles] },
                ],
            });

            await newState.setChannel(channel);

            const embed = new EmbedBuilder()
                .setAuthor({ name: 'BlackWell Ses Yönetimi', iconURL: guild.iconURL() })
                .setDescription(`Selam ${user}, odan hazır!\n\n**Kontrol Paneli:**`)
                .addFields(
                    { name: '📝 İsim', value: 'Kanal adını değiştirir.', inline: true },
                    { name: '🔒 Kilit', value: 'Odayı kapatır.', inline: true },
                    { name: '🔓 Aç', value: 'Odayı açar.', inline: true }
                )
                .setThumbnail(user.displayAvatarURL({ dynamic: true }))
                .setFooter({ text: `Kanal Sahibi: ${user.id}` })
                .setColor('#2b2d31')
                .setTimestamp();

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('rename').setLabel('İsim Değiştir').setEmoji('📝').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('lock').setLabel('Kilit Kapat').setEmoji('🔒').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('unlock').setLabel('Kilidi Aç').setEmoji('🔓').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('kick').setLabel('Yasakla').setEmoji('🚫').setStyle(ButtonStyle.Danger),
            );

            await channel.send({ content: `${user}`, embeds: [embed], components: [row] });
            console.log(`✅ Oda oluşturuldu: ${channel.name} (Sahibi: ${user.tag})`);
        } catch (err) { 
            console.error('Oda oluşturma hatası:', err); 
        }
    }

    if (oldState.channel && oldState.channel.parentId === CATEGORY_ID) {
        if (oldState.channelId !== JOIN_TO_CREATE_ID && oldState.channel.members.size === 0) {
            try { 
                await oldState.channel.delete(); 
                console.log(`🗑️ Oda silindi: ${oldState.channel.name}`);
            } catch (err) {}
        }
    }
});

client.on('interactionCreate', async interaction => {
    const { customId, channel, member, guild } = interaction;

    // Sahibi Kontrolü
    if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) {
        const messages = await channel.messages.fetch({ limit: 10 }).catch(() => null);
        if (!messages) return;
        const panelMsg = messages.find(m => m.embeds[0]?.footer?.text?.includes('Kanal Sahibi:'));
        if (!panelMsg) return;
        const ownerId = panelMsg.embeds[0].footer.text.split(': ')[1];
        if (member.id !== ownerId) return interaction.reply({ content: "❌ Bu odayı sadece sahibi yönetebilir!", ephemeral: true });
    }

    // İSİM DEĞİŞTİRME BUTONU (MODAL AÇAR)
    if (customId === 'rename') {
        const modal = new ModalBuilder().setCustomId('rename_modal').setTitle('Kanal İsmini Değiştir');
        const nameInput = new TextInputBuilder()
            .setCustomId('new_name')
            .setLabel('Yeni kanal adı ne olsun?')
            .setStyle(TextInputStyle.Short)
            .setMaxLength(20)
            .setRequired(true);
        modal.addComponents(new ActionRowBuilder().addComponents(nameInput));
        return interaction.showModal(modal);
    }

    // MODAL GÖNDERİLDİĞİNDE
    if (interaction.isModalSubmit() && customId === 'rename_modal') {
        const newName = interaction.fields.getTextInputValue('new_name');
        const currentEmoji = channel.name.split('┃')[0];
        await channel.setName(`${currentEmoji}┃${newName}`);
        return interaction.reply({ content: `✅ Kanal ismi **${newName}** olarak güncellendi!`, ephemeral: true });
    }

    // DİĞER BUTONLAR
    if (customId === 'lock') {
        await channel.permissionOverwrites.edit(guild.id, { Connect: false });
        await channel.permissionOverwrites.edit(member.id, { Connect: true });
        return interaction.reply({ content: "🔒 **Kanal Kilitlendi!**", ephemeral: true });
    }

    if (customId === 'unlock') {
        await channel.permissionOverwrites.edit(guild.id, { Connect: null });
        return interaction.reply({ content: "🔓 **Kanal Kilidi Açıldı!**", ephemeral: true });
    }

    if (customId === 'kick') {
        const members = channel.members.filter(m => m.id !== member.id);
        if (members.size === 0) return interaction.reply({ content: "❌ Odada kimse yok!", ephemeral: true });
        const select = new StringSelectMenuBuilder()
            .setCustomId('ban_menu')
            .setPlaceholder('Yasaklanacak üyeyi seç...')
            .addOptions(members.map(m => ({ label: m.user.username, value: m.id, emoji: '👤' })));
        return interaction.reply({ content: 'Yasaklanacak kişiyi seç:', components: [new ActionRowBuilder().addComponents(select)], ephemeral: true });
    }

    if (customId === 'ban_menu') {
        const targetId = interaction.values[0];
        const targetMember = await guild.members.fetch(targetId);
        await channel.permissionOverwrites.edit(targetId, { Connect: false, ViewChannel: false });
        if (targetMember.voice.channelId === channel.id) await targetMember.voice.disconnect();
        return interaction.reply({ content: `✅ **${targetMember.user.username}** yasaklandı!`, ephemeral: true });
    }
});

client.login(process.env.TOKEN);