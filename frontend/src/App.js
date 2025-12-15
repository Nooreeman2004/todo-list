import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';
import Auth from './components/Auth';
import './App.css';

const API_URL = `http://${window.location.hostname}:5000/api/todos`;

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [todos, setTodos] = useState([]);
  const [newTodo, setNewTodo] = useState('');
  const [newPriority, setNewPriority] = useState('medium');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [filter, setFilter] = useState('all');
  const [showWelcome, setShowWelcome] = useState(false);
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, type: null, id: null });

  // Check authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser && !user) {
        setShowWelcome(true);
        setTimeout(() => setShowWelcome(false), 3000);
      }
      setUser(currentUser);
      setLoading(false);
      if (currentUser) {
        fetchTodos(currentUser.uid);
      }
    });

    return () => unsubscribe();
  }, [user]);

  const fetchTodos = async (userId) => {
    try {
      const response = await axios.get(`${API_URL}/${userId}`);
      setTodos(response.data);
    } catch (error) {
      console.error('Error fetching todos:', error);
    }
  };

  const handleLogin = (loggedInUser) => {
    setUser(loggedInUser);
    fetchTodos(loggedInUser.uid);
  };

  const initiateLogout = () => {
    setConfirmModal({ isOpen: true, type: 'LOGOUT', id: null });
  };

  const initiateDelete = (id) => {
    setConfirmModal({ isOpen: true, type: 'DELETE', id: id });
  };

  const closeConfirmModal = () => {
    setConfirmModal({ isOpen: false, type: null, id: null });
  };

  const executeAction = async () => {
    if (confirmModal.type === 'LOGOUT') {
      try {
        await signOut(auth);
        setUser(null);
        setTodos([]);
        setShowWelcome(false);
      } catch (error) {
        console.error('Error logging out:', error);
      }
    } else if (confirmModal.type === 'DELETE') {
      try {
        await axios.delete(`${API_URL}/${confirmModal.id}`);
        setTodos(todos.filter(t => t._id !== confirmModal.id));
      } catch (error) {
        console.error('Error deleting todo:', error);
        alert('Failed to delete todo');
      }
    }
    closeConfirmModal();
  };

  const addTodo = async (e) => {
    e.preventDefault();
    if (!newTodo.trim()) return;

    try {
      const response = await axios.post(API_URL, {
        userId: user.uid,
        title: newTodo,
        completed: false,
        priority: newPriority
      });
      setTodos([response.data, ...todos]);
      setNewTodo('');
      setNewPriority('medium');
    } catch (error) {
      console.error('Error adding todo:', error);
      alert('Failed to add todo');
    }
  };

  const toggleTodo = async (id, completed) => {
    try {
      const todo = todos.find(t => t._id === id);
      const response = await axios.put(`${API_URL}/${id}`, {
        ...todo,
        completed: !completed
      });
      setTodos(todos.map(t => t._id === id ? response.data : t));
    } catch (error) {
      console.error('Error updating todo:', error);
      alert('Failed to update todo');
    }
  };

  const startEdit = (todo) => {
    setEditingId(todo._id);
    setEditText(todo.title);
  };

  const saveEdit = async (id) => {
    if (!editText.trim()) return;

    try {
      const todo = todos.find(t => t._id === id);
      const response = await axios.put(`${API_URL}/${id}`, {
        ...todo,
        title: editText
      });
      setTodos(todos.map(t => t._id === id ? response.data : t));
      setEditingId(null);
      setEditText('');
    } catch (error) {
      console.error('Error updating todo:', error);
      alert('Failed to update todo');
    }
  };

  const deleteTodo = async (id) => initiateDelete(id);

  const getFilteredTodos = () => {
    let filtered = todos;

    // Search Filter
    if (searchQuery) {
      filtered = filtered.filter(t =>
        t.title.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Status Filter
    switch (filter) {
      case 'active':
        return filtered.filter(t => !t.completed);
      case 'completed':
        return filtered.filter(t => t.completed);
      default:
        return filtered;
    }
  };

  if (loading) return <div className="loading">Loading...</div>;

  // Progress Calculation
  const completedCount = todos.filter(t => t.completed).length;
  const progress = todos.length > 0 ? Math.round((completedCount / todos.length) * 100) : 0;

  return (
    <div className="App">
      <div className="floating-shapes">
        <div className="shape"></div>
        <div className="shape"></div>
        <div className="shape"></div>
        <div className="shape"></div>
      </div>

      {confirmModal.isOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3>Are you sure?</h3>
            <p>
              {confirmModal.type === 'LOGOUT'
                ? 'Do you really want to log out?'
                : 'This action cannot be undone.'}
            </p>
            <div className="modal-actions">
              <button className="cancel-btn" onClick={closeConfirmModal}>Cancel</button>
              <button className="confirm-btn" onClick={executeAction}>Confirm</button>
            </div>
          </div>
        </div>
      )}

      {!user ? (
        <Auth onLogin={handleLogin} />
      ) : (
        <>
          {showWelcome && (
            <div className="welcome-toast">
              <span>🎉</span> Welcome back!
            </div>
          )}
          <header className="app-header">
            <div className="header-content">
              <div>
                <h1>📝 Todo List</h1>
                <p>Welcome, {user.email}</p>
                <div className="progress-container">
                  <div className="progress-labels">
                    <span>Progress</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${progress}%` }}
                    ></div>
                  </div>
                </div>
              </div>
              <button className="logout-btn" onClick={initiateLogout}>Logout</button>
            </div>
          </header>

          <div className="todo-container">
            <div className="todo-wrapper">

              {/* Search Bar */}
              <div className="search-bar">
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  placeholder="Search tasks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Add Todo Form */}
              <form onSubmit={addTodo} className="add-todo-form">
                <div className="input-group">
                  <input
                    type="text"
                    value={newTodo}
                    onChange={(e) => setNewTodo(e.target.value)}
                    placeholder="What needs to be done?"
                    className="todo-input"
                  />
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
                    className={`priority-select ${newPriority}`}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <button type="submit" className="add-btn">Add</button>
              </form>

              {/* Filter Buttons */}
              <div className="filter-buttons">
                <button
                  className={filter === 'all' ? 'active' : ''}
                  onClick={() => setFilter('all')}
                >
                  All
                </button>
                <button
                  className={filter === 'active' ? 'active' : ''}
                  onClick={() => setFilter('active')}
                >
                  Active
                </button>
                <button
                  className={filter === 'completed' ? 'active' : ''}
                  onClick={() => setFilter('completed')}
                >
                  Completed
                </button>
              </div>

              {/* Todo List */}
              <div className="todos-list">
                {getFilteredTodos().length === 0 ? (
                  <div className="empty-state">
                    <p>No todos found matching your criteria.</p>
                  </div>
                ) : (
                  getFilteredTodos().map((todo) => (
                    <div key={todo._id} className={`todo-item ${todo.completed ? 'completed' : ''}`}>
                      <input
                        type="checkbox"
                        checked={todo.completed}
                        onChange={() => toggleTodo(todo._id, todo.completed)}
                        className="todo-checkbox"
                      />

                      <div className="todo-content">
                        {editingId === todo._id ? (
                          <input
                            type="text"
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            onBlur={() => saveEdit(todo._id)}
                            onKeyPress={(e) => e.key === 'Enter' && saveEdit(todo._id)}
                            className="edit-input"
                            autoFocus
                          />
                        ) : (
                          <div className="text-wrapper">
                            <span className="todo-text" onClick={() => toggleTodo(todo._id, todo.completed)}>
                              {todo.title}
                            </span>
                            <span className={`priority-badge ${todo.priority || 'medium'}`}>
                              {todo.priority || 'medium'}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="todo-actions">
                        <button className="edit-btn" onClick={() => startEdit(todo)}>✏️</button>
                        <button className="delete-btn" onClick={() => initiateDelete(todo._id)}>🗑️</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default App;
