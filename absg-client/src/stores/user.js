import { defineStore } from 'pinia'
import axios from 'axios'
import { parseAxiosResponse } from '../middleware/CommonHelper'

const CONFIRM_DELAY = 1000

export const useUserStore = defineStore('user', {
  state: () => ({
    user: null,
    isAuthenticated: false
  }),

  getters: {
    currentUser: (state) => state.user,
    isLoggedIn: (state) => state.isAuthenticated && state.user !== null,
    userId: (state) => state.user?.id,
    username: (state) => state.user?.username,
    userRoles: (state) => state.user?.roles || [],
    isAdmin: (state) => state.user?.roles?.includes('admin') || false,
    avatarUrl: (state) => {
      if (!state.user?.id) return null
      const idAsStr = `${state.user.id}`
      return `/files/avatars/${idAsStr.padStart(3, '0')}.png`
    }
  },

  actions: {
    /**
     * Set the current user and update authentication state
     * @param {Object} user - User object from API
     */
    setCurrentUser(user) {
      if (user) {
        // Add avatarUrl if user has an id
        if (user.id) {
          const idAsStr = `${user.id}`
          user.avatarUrl = `/files/avatars/${idAsStr.padStart(3, '0')}.png`
        }
        this.user = user
        this.isAuthenticated = true
      } else {
        this.user = null
        this.isAuthenticated = false
      }
    },

    /**
     * Update user data (for profile updates, etc.)
     * @param {Object} userData - Partial user data to update
     */
    updateUser(userData) {
      if (this.user) {
        this.user = { ...this.user, ...userData }
        // Ensure avatarUrl is present
        if (this.user.id && !this.user.avatarUrl) {
          const idAsStr = `${this.user.id}`
          this.user.avatarUrl = `/files/avatars/${idAsStr.padStart(3, '0')}.png`
        }
      }
    },

    /**
     * Log in user with credentials
     * @param {Object} credentials - { username, password }
     * @returns {Promise<Object>} User object
     */
    async login(credentials) {
      try {
        const response = await axios.post('/api/login', credentials)
        const user = parseAxiosResponse(response)
        this.setCurrentUser(user)
        return user
      } catch (error) {
        this.logout()
        throw error
      }
    },

    /**
     * Log out current user
     */
    async logout() {
      try {
        await axios.post('/api/logout')
      } catch (error) {
        console.error('Logout error:', error)
      } finally {
        this.setCurrentUser(null)
      }
    },

    /**
     * Vérifie auprès du serveur que la session est toujours valable.
     * Sans réponse claire (coupure, serveur qui redémarre), on garde l'utilisateur connu.
     * @returns {Promise<Object|null>} l'utilisateur, ou null si la session n'est plus reconnue
     */
    async checkSession() {
      const token = axios.defaults.headers.common.Authorization
      try {
        let response = await axios.get('/api/auth/check')
        if (response?.status === 204 && token) {
          // Juste après une connexion, le serveur peut ne pas encore connaître le jeton : on confirme avant de déconnecter
          await new Promise(resolve => setTimeout(resolve, CONFIRM_DELAY))
          response = await axios.get('/api/auth/check')
        }
        // Connexion ou déconnexion entre-temps : cette réponse ne concerne plus la session en cours
        if (axios.defaults.headers.common.Authorization !== token) {
          return this.user
        }
        const user = parseAxiosResponse(response)
        if (user || response?.status === 204) {
          this.setCurrentUser(user)
        }
      } catch {
        // Une session refusée (401) est déjà traitée par l'intercepteur de router.js
      }
      return this.user
    },

    /**
     * Update user password
     * @param {Object} passwordData - { oldPassword, newPassword }
     * @returns {Promise<Object>} Updated user object
     */
    async changePassword(passwordData) {
      const response = await axios.post('/api/users/change-pwd', passwordData)
      const user = parseAxiosResponse(response)
      if (user) {
        this.updateUser(user)
      }
      return user
    },

    /**
     * Update user profile
     * @param {Object} profileData - Profile data to update
     * @returns {Promise<Object>} Updated user object
     */
    async updateProfile(profileData) {
      const response = await axios.put('/api/users/profile', profileData)
      const user = parseAxiosResponse(response)
      if (user) {
        this.updateUser(user)
      }
      return user
    }
  }
})
