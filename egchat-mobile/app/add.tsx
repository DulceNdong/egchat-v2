import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function AddContactLink() {
  const { id, phone, name } = useLocalSearchParams<{ id?: string; phone?: string; name?: string }>();
  return <Redirect href={{ pathname: '/contacts', params: { userId: id, phone, name, action: 'add' } }} />;
}
